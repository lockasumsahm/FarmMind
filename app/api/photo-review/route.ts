import { rateLimitResponse, readRequestBytes, sameOriginRequest } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reviewSchema = z.object({
  observations: z.array(z.string().min(1).max(300)).max(6),
  possibleExplanations: z.array(z.string().min(1).max(300)).max(4),
  checks: z.array(z.string().min(1).max(300)).max(5),
  limitations: z.string().min(1).max(700)
});

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  return NextResponse.json({configured:Boolean(process.env.OPENAI_API_KEY)},{headers:{"Cache-Control":"no-store"}});
}

export async function POST(request: Request) {
  if(!sameOriginRequest(request))return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
  const limited = await rateLimitResponse(request,{bucket:"photo-review",limit:5,windowMs:60*60_000});
  if (limited) return limited;
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BYTES + 256 * 1024) {
    return NextResponse.json({ error: "The upload must be smaller than 4 MB." }, { status: 413 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Photo review is not configured yet. Add OPENAI_API_KEY to the server environment to enable it." },
      { status: 503 }
    );
  }

  try {
    if (!request.headers.get("content-type")?.toLowerCase().includes("multipart/form-data")) {
      return NextResponse.json({error:"Send the photograph as multipart form data."},{status:415});
    }
    const bodyBytes = await readRequestBytes(request,MAX_BYTES+256*1024);
    if (bodyBytes === null) return NextResponse.json({error:"The upload must be smaller than 4 MB."},{status:413});
    const formHeaders = new Headers(request.headers);
    formHeaders.delete("content-length");
    formHeaders.delete("transfer-encoding");
    let form: FormData;
    try {
      const formBody = new ArrayBuffer(bodyBytes.byteLength);
      new Uint8Array(formBody).set(bodyBytes);
      const formRequest = new Request(request.url,{method:"POST",headers:formHeaders,body:formBody});
      form = await formRequest.formData();
    } catch {
      return NextResponse.json({error:"The photograph upload could not be read."},{status:400});
    }
    const image = form.get("image");
    const crop = String(form.get("crop") ?? "Unknown crop").slice(0, 40);
    

    if (!(image instanceof File)) {
      return NextResponse.json({ error: "Choose a crop photograph first." }, { status: 400 });
    }
    if (!allowedTypes.has(image.type)) {
      return NextResponse.json({ error: "Use a JPEG, PNG or WebP image." }, { status: 415 });
    }
    if (image.size < 1 || image.size > MAX_BYTES) {
      return NextResponse.json({ error: "The image must be smaller than 4 MB." }, { status: 413 });
    }

    const bytes = Buffer.from(await image.arrayBuffer());
    const actualType = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg"
      : bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png"
      : bytes.toString("ascii",0,4)==="RIFF" && bytes.toString("ascii",8,12)==="WEBP" ? "image/webp" : null;
    if (actualType !== image.type) return NextResponse.json({ error: "The uploaded file does not match its image type." }, { status: 415 });
    const base64 = bytes.toString("base64");
    const imageUrl = "data:" + image.type + ";base64," + base64;
    const locationContext = "No location is needed for visual review.";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + apiKey
      },
      body: JSON.stringify({
        model: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: "You are a cautious agricultural image-observation assistant. Inspect only what is visibly present in the supplied photograph. Do not claim a definitive disease, pest, nutrient deficiency, crop species, severity, yield impact, or cause unless the image clearly supports it; even then describe it as a possibility, not a diagnosis. Never prescribe pesticides, herbicides, fungicides, fertilizer rates, or chemical treatments. Separate visible observations from possible explanations. If the image is blurry, distant, poorly lit, or insufficient, say so and ask for a clearer close-up or field inspection. Return valid JSON with observations (array), possibleExplanations (array), checks (array), limitations (string)."
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Review this farmer-submitted crop photograph. Crop selected in the app: " + crop + ". " + locationContext + " Provide visual observations only, cautious possible explanations, and low-risk checks a farmer can perform. Do not invent details that cannot be seen."
              },
              {
                type: "image_url",
                image_url: { url: imageUrl, detail: "high" }
              }
            ]
          }
        ]
      }),
      signal: AbortSignal.timeout(35_000),
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "The photo review provider did not complete the request. Try again later." },
        { status: 502 }
      );
    }

    const data = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) {
      return NextResponse.json({ error: "The photo review returned no usable observations." }, { status: 502 });
    }

    const parsed = reviewSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return NextResponse.json({ error: "The photo review response did not pass validation." }, { status: 502 });
    }

    return NextResponse.json({
      ...parsed.data,
      reviewedAt: new Date().toISOString(),
      method: "AI-assisted visual observation",
      stored: false
    }, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return NextResponse.json(
      { error: "The photo could not be reviewed. Check the connection and try again." },
      { status: 500 }
    );
  }
}
