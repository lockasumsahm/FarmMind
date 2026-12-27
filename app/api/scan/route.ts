import { NextResponse } from "next/server";
import { z } from "zod";
import { runFarmScan, type FarmScan } from "@/lib/farmmind";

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

const aiSchema = z.object({
  headline: z.string().min(1).max(180),
  diagnosis: z.string().min(1).max(1200)
});

async function addAiNarrative(scan: FarmScan): Promise<FarmScan> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { ...scan, aiStatus: "not-configured" };

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You are an agricultural data editor. You may only paraphrase the supplied baseline headline and diagnosis. Do not add facts, measurements, dates, causes, risks, pest sightings, soil test results, yield estimates, fertilizer rates, pesticide advice, or new actions. Preserve every caveat and uncertainty. Do not strengthen the certainty of any statement. Return JSON only with headline and diagnosis."
          },
          {
            role: "user",
            content: "Rewrite only the baseline headline and diagnosis. Do not write or change recommendations or the yield note; those remain deterministic. The telemetry is supplied only so you can preserve the meaning of the baseline. Payload: " + JSON.stringify({
              baseline_bulletin: scan.bulletin,
              input: scan.input,
              vegetation: scan.vegetation,
              weather: scan.weather,
              soil: scan.soil,
              solar: scan.solar,
              scores: scan.scores,
              risks: scan.risks,
              sources: scan.sources
            })
          }
        ]
      }),
      signal: AbortSignal.timeout(18_000),
      cache: "no-store"
    });

    if (!response.ok) return { ...scan, aiStatus: "unavailable" };
    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return { ...scan, aiStatus: "unavailable" };

    const parsed = aiSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return { ...scan, aiStatus: "unavailable" };

    return {
      ...scan,
      aiStatus: "used",
      bulletin: {
        ...scan.bulletin,
        headline: parsed.data.headline,
        diagnosis: parsed.data.diagnosis,
        method: "ai-assisted"
      }
    };
  } catch {
    return { ...scan, aiStatus: "unavailable" };
  }
}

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
    const result = scan; // Keep the field bulletin deterministic and avoid transmitting field coordinates to an AI service.
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    const message = "The scan could not be completed. Please try again."
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
