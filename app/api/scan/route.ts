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
  irrigationMethod: z.string().trim().max(60).optional().nullable()
});

export async function POST(request: Request) {
  try {
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({error: "Invalid JSON request."}, {status: 400}); }
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Check the coordinates, crop name and optional field details.", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const scan = await runFarmScan(parsed.data);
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
