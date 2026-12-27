import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Water planner",description:"Reference ET and crop water scenarios",...(getSiteUrl()?{alternates:{canonical:"/water"}}:{})};
export default function Page(){return <FarmMindView view="/water" />;}
