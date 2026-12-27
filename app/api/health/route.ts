import { cloudConfig } from "@/lib/cloud-config";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "FarmMind API",
    checkedAt: new Date().toISOString(),
    capabilities: {
      publicDataFeeds: true,
      photoReview: Boolean(process.env.OPENAI_API_KEY),
      mandiPrices: Boolean(process.env.PAKDATAHUB_API_KEY),
      distributedRateLimiting: Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
      persistentFarmRecords: Boolean(cloudConfig())
    }
  }, {
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
