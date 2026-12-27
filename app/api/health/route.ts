import { cloudConfig } from "@/lib/cloud-config";
import { getSiteUrl } from "@/lib/site-url";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const distributedConfigured = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
  const strictRateLimits = process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING === "true";
  const authEmailFlowsEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH_EMAILS === "true";
  return NextResponse.json({
    status: "ok",
    service: "FarmMind API",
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
