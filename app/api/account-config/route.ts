import { NextResponse } from "next/server";
import { cloudConfig } from "@/lib/cloud-config";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = cloudConfig();
  const authEmailsEnabled = process.env.NEXT_PUBLIC_ENABLE_AUTH_EMAILS === "true";
  return NextResponse.json(
    config ? { configured: true, ...config, authEmailsEnabled } : { configured: false, authEmailsEnabled: false },
    { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } }
  );
}
