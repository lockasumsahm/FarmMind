import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Market prices",description:"Look up reported wholesale prices",...(getSiteUrl()?{alternates:{canonical:"/markets"}}:{})};
export default function Page(){return <FarmMindView view="/markets" />;}
