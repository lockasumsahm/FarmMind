import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Research",description:"Data sources, methodology and limitations",...(getSiteUrl()?{alternates:{canonical:"/research"}}:{})};
export default function Page(){return <FarmMindView view="/research" />;}
