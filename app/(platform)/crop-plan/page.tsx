import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Crop plan",description:"Growth stages, tailored guidance and field journal",...(getSiteUrl()?{alternates:{canonical:"/crop-plan"}}:{})};
export default function Page(){return <FarmMindView view="/crop-plan" />;}
