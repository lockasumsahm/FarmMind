import { createHash } from "node:crypto";

type RateLimitPolicy = {
  bucket: string;
  limit: number;
  windowMs: number;
};

type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
};

const memory = new Map<string, { count: number; resetAt: number }>();
const MAX_MEMORY_KEYS = 10_000;
const UPSTASH_SCRIPT = "local count = redis.call('INCR', KEYS[1]); if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; local ttl = redis.call('PTTL', KEYS[1]); return {count, ttl}";

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function clientIdentity(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  // In production, only trust the edge-supplied real-IP header. X-Forwarded-For
  // can contain client-controlled values when a trusted proxy is absent.
  if (process.env.NODE_ENV === "production") return realIp || "unknown";
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return realIp || forwarded || "unknown";
}

export function consumeMemoryRateLimit(
  identity: string,
  policy: RateLimitPolicy,
  now = Date.now()
): RateLimitResult {
  const key = policy.bucket + ":" + digest(identity);
  let entry = memory.get(key);
  if (!entry && memory.size >= MAX_MEMORY_KEYS) {
    for (const [candidate,value] of memory) if(now>=value.resetAt)memory.delete(candidate);
    if(memory.size>=MAX_MEMORY_KEYS)return {allowed:false,limit:policy.limit,remaining:0,resetAt:now+policy.windowMs};
  }
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + policy.windowMs };
  }
  entry.count += 1;
  memory.set(key, entry);

  if (memory.size > MAX_MEMORY_KEYS) {
    for (const [candidate, value] of memory) {
      if (now >= value.resetAt) memory.delete(candidate);
      if (memory.size <= MAX_MEMORY_KEYS * 0.8) break;
    }
  }

  return {
    allowed: entry.count <= policy.limit,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - entry.count),
    resetAt: entry.resetAt
  };
}

async function consumeDistributedRateLimit(
  identity: string,
  policy: RateLimitPolicy
): Promise<RateLimitResult | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        "EVAL",
        UPSTASH_SCRIPT,
        "1",
        "farmmind:ratelimit:v1:" + policy.bucket + ":" + digest(identity),
        String(policy.windowMs)
      ]),
      signal: AbortSignal.timeout(1_500),
      cache: "no-store"
    });
    if (!response.ok) return null;
    const payload = await response.json() as { result?: unknown };
    if (!Array.isArray(payload.result) || payload.result.length < 2) return null;
    const count = Number(payload.result[0]);
    const ttl = Number(payload.result[1]);
    if (!Number.isFinite(count) || !Number.isFinite(ttl) || count < 1 || ttl < 0) return null;
    const now = Date.now();
    return {
      allowed: count <= policy.limit,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - count),
      resetAt: now + ttl
    };
  } catch {
    return null;
  }
}

export async function rateLimitResponse(
  request: Request,
  policy: RateLimitPolicy
): Promise<Response | null> {
  const identity = clientIdentity(request);
  const distributed = await consumeDistributedRateLimit(identity, policy);
  const strictRequired = process.env.NODE_ENV === "production"
    && process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING === "true";
  if (!distributed && strictRequired) {
    return new Response(JSON.stringify({
      error: "Request protection is temporarily unavailable. Please try again later."
    }), {
      status: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "30",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }
  const result = distributed ?? consumeMemoryRateLimit(identity, policy);

  if (result.allowed) return null;
  const retryAfter = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1_000));
  return new Response(JSON.stringify({
    error: "Too many requests. Please wait before trying again.",
    retryAfterSeconds: retryAfter
  }), {
    status: 429,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Retry-After": String(retryAfter),
      "X-RateLimit-Limit": String(result.limit),
      "X-RateLimit-Remaining": "0",
      "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1_000)),
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function readRequestBytes(
  request: Request,
  maxBytes: number
): Promise<Uint8Array | null> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return null;
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export function sameOriginRequest(request:Request):boolean {
  if(request.headers.get("sec-fetch-site")==="cross-site")return false;
  const origin=request.headers.get("origin");
  if(!origin)return true;
  try{
    const requestUrl=new URL(request.url);
    const host=request.headers.get("x-forwarded-host")?.trim()||request.headers.get("host")?.trim()||requestUrl.host;
    const protocol=request.headers.get("x-forwarded-proto")?.trim()||requestUrl.protocol.slice(0,-1);
    const expectedOrigin=new URL(protocol+"://"+host).origin;
    return new URL(origin).origin===expectedOrigin;
  }catch{return false;}
}
