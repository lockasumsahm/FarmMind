import { cloudConfig } from "@/lib/cloud-config";
import { getSiteUrl } from "@/lib/site-url";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const distributedConfigured = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
  const strictRateLimits = process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING === "true";
  const authEmailFlowsEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH_EMAILS === "true";
  const warnings:string[]=[];
  if(!distributedConfigured)warnings.push("Distributed rate limiting is not configured; process-local limits are not sufficient for public traffic.");
  if(!authEmailFlowsEnabled)warnings.push("New account registration and password recovery are disabled until production email delivery is verified.");
  if(!process.env.OPENAI_API_KEY)warnings.push("Automatic photo review is unavailable; the free guided inspection remains available.");
  if(!process.env.PAKDATAHUB_API_KEY)warnings.push("Live in-app mandi prices are unavailable; official public market links remain available.");
  return NextResponse.json({
    status: "ok",
    service: "FarmMind API",
    warnings,
    runtimeReadiness: warnings.length ? "degraded" : "configured",
    checkedAt: new Date().toISOString(),
    capabilities: {
      // Public providers are queried when a farmer requests a scan; this endpoint does not probe them.
      publicDataFeeds: "queried-on-demand",
      photoReview: Boolean(process.env.OPENAI_API_KEY),
      mandiPrices: Boolean(process.env.PAKDATAHUB_API_KEY),
      distributedRateLimiting: distributedConfigured,
      rateLimitMode: distributedConfigured ? (strictRateLimits ? "upstash-strict" : "upstash-with-memory-fallback") : "process-local-only",
      strictRateLimitEnforcement: strictRateLimits,
      persistentFarmRecords: Boolean(cloudConfig()),
      cloudConnectivity: "not-probed",
      authEmailFlowsEnabled,
      canonicalSiteUrlConfigured: Boolean(getSiteUrl())
    }
  }, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
