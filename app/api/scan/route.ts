import { measureBoundary } from "@/lib/field-planning";
import { rateLimitResponse, readRequestBytes, sameOriginRequest } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runFarmScan } from "@/lib/farmmind";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const inputSchema = z.object({
  latitude: z.number().finite().min(-60).max(60),
  longitude: z.number().finite().min(-180).max(180),
  crop: z.string().trim().min(1).max(40),
  plantingDate: z.string().date().optional().nullable(),
  areaAcres: z.number().finite().positive().max(100000).optional().nullable(),
  variety: z.string().trim().max(80).optional().nullable(),
  soilTexture: z.string().trim().max(40).optional().nullable(),
  irrigationMethod: z.string().trim().max(60).optional().nullable(),
  boundary: z.array(z.object({lat:z.number().finite().min(-60).max(60),lon:z.number().finite().min(-180).max(180)})).min(3).max(100).optional().nullable()
});

export async function POST(request: Request) {
  try {
    if(!sameOriginRequest(request))return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
    const limited = await rateLimitResponse(request,{bucket:"scan",limit:8,windowMs:10*60_000});
    if (limited) return limited;
    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return NextResponse.json({error:"Send scan details as JSON."},{status:415});
    }
    const bytes = await readRequestBytes(request,16*1024);
    if (bytes === null) return NextResponse.json({error:"The scan request is too large."},{status:413});
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { return NextResponse.json({error: "Invalid JSON request."}, {status: 400}); }
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Check the coordinates, crop name and optional field details.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if(parsed.data.boundary&&!measureBoundary(parsed.data.boundary)){
      return NextResponse.json({error:"The field boundary is invalid or exceeds the supported area. Check the corners and try again."},{status:400});
    }
    const scan = await runFarmScan(parsed.data);
    if (scan.dataCoverage.availableSources === 0) {
      return NextResponse.json({ error: "No usable field data returned. Check the location or try again later.", sources: scan.sources },
        { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } });
    }
    return NextResponse.json(scan, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    const message = "The scan could not be completed. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
