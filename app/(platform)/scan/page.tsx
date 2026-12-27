import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Field scan",description:"Select your field and collect real public data",...(getSiteUrl()?{alternates:{canonical:"/scan"}}:{})};
export default function Page(){return <FarmMindView view="/scan" />;}
