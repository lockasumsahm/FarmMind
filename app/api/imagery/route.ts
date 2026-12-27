import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const inputSchema = z.object({
  latitude: z.string().trim().min(1).pipe(z.coerce.number().finite().min(-60).max(60)),
  longitude: z.string().trim().min(1).pipe(z.coerce.number().finite().min(-180).max(180))
});

type StacAsset = { href?: string; roles?: string[]; title?: string };
type StacFeature = {
  id?: string;
  properties?: {
    datetime?: string;
    "eo:cloud_cover"?: number;
    platform?: string;
    constellation?: string;
  };
  assets?: Record<string, StacAsset>;
  links?: Array<{ rel?: string; href?: string }>;
};

function safeHttps(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = inputSchema.safeParse({
    latitude: url.searchParams.get("latitude"),
    longitude: url.searchParams.get("longitude")
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid latitude and longitude." }, { status: 400 });
  }

  const { latitude, longitude } = parsed.data;
  const end = new Date();
  const start = new Date(end.getTime() - 90 * 86_400_000);
  const datetime = start.toISOString() + "/" + end.toISOString();

  try {
    const response = await fetch("https://earth-search.aws.element84.com/v1/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/geo+json" },
      body: JSON.stringify({
        collections: ["sentinel-2-l2a"],
        intersects: {
          type: "Point",
          coordinates: [longitude, latitude]
        },
        datetime,
        limit: 40
      }),
      signal: AbortSignal.timeout(16_000),
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "The Sentinel-2 catalogue is temporarily unavailable.", scenes: [] },
        { status: 502 }
      );
    }

    const payload = await response.json() as { features?: StacFeature[] };
    const scenes = (payload.features ?? [])
      .map((feature) => {
        const previewUrl = safeHttps(feature.assets?.thumbnail?.href);
        const sceneUrl = safeHttps(feature.links?.find((link) => link.rel === "self")?.href);
        const cloud = feature.properties?.["eo:cloud_cover"];
        const datetimeValue = feature.properties?.datetime;
        return {
          id: feature.id ?? "",
          date: typeof datetimeValue === "string" && Number.isFinite(Date.parse(datetimeValue)) ? datetimeValue : null,
          cloudCover: typeof cloud === "number" && Number.isFinite(cloud) && cloud >= 0 && cloud <= 100 ? cloud : null,
          platform: feature.properties?.platform ?? feature.properties?.constellation ?? "Sentinel-2",
          previewUrl,
          sceneUrl
        };
      })
      .filter((scene) => scene.id && scene.date && scene.previewUrl)
      .sort((a, b) => {
        const aDate = Date.parse(a.date ?? "");
        const bDate = Date.parse(b.date ?? "");
        return bDate - aDate;
      })
      .slice(0, 8);

    return NextResponse.json({
      scenes,
      searchedFrom: start.toISOString(),
      searchedTo: end.toISOString(),
      provider: "Copernicus Sentinel-2 L2A via Element 84 Earth Search",
      resolution: "Catalogue thumbnails; not field-resolution imagery",
      attribution: "Contains modified Copernicus Sentinel data",
      sourceUrl: "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a"
    }, {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return NextResponse.json(
      { error: "The satellite catalogue request timed out. Try again later.", scenes: [] },
      { status: 504 }
    );
  }
}
