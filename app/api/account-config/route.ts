import { NextResponse } from "next/server";
import { cloudConfig } from "@/lib/cloud-config";
export const dynamic="force-dynamic";
export async function GET(){
  const config=cloudConfig();
  return NextResponse.json(config?{configured:true,...config}:{configured:false},{headers:{"Cache-Control":"no-store"}});
}
