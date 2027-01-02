import { rateLimitResponse, sameOriginRequest } from "@/lib/http-security";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if(!sameOriginRequest(request))return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
  const limited = await rateLimitResponse(request,{bucket:"geocode",limit:60,windowMs:60_000});
  if (limited) return limited;
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 100) {
    return NextResponse.json({ results: [] });
  }

  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", query);
    url.searchParams.set("count", "6");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const response = await fetch(url, {
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 3_600 },
      headers: { Accept: "application/json" }
    });
    if (!response.ok) {
      return NextResponse.json({ error: "The place search service is temporarily unavailable." }, { status: 502 });
    }

    const payload = await response.json() as {
      results?: Array<{
        id?: number;
        name?: string;
        admin1?: string;
        country?: string;
        latitude?: number;
        longitude?: number;
        timezone?: string;
      }>;
    };

    const results = (payload.results ?? [])
      .filter((item) => typeof item.latitude==="number"&&Number.isFinite(item.latitude)&&Math.abs(item.latitude)<=90&&typeof item.longitude==="number"&&Number.isFinite(item.longitude)&&Math.abs(item.longitude)<=180&&typeof item.name==="string"&&item.name.trim().length>0)
      .map((item) => ({
        id: item.id,
        name: item.name ?? "Unknown place",
        region: [item.admin1, item.country].filter(Boolean).join(", "),
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone ?? null
      }));

    return NextResponse.json({ results }, {
      headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" }
    });
  } catch {
    return NextResponse.json({ error: "Place search timed out. You can enter coordinates manually." }, { status: 504 });
  }
}
