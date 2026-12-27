import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Field report",description:"Weather, vegetation, soil and source evidence",...(getSiteUrl()?{alternates:{canonical:"/report"}}:{})};
export default function Page(){return <FarmMindView view="/report" />;}
