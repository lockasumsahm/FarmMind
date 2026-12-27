import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"My workspace",description:"Saved fields, records and cloud backups",...(getSiteUrl()?{alternates:{canonical:"/workspace"}}:{})};
export default function Page(){return <FarmMindView view="/workspace" />;}
