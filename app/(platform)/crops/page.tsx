import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Crop library",description:"Explore nine crop profiles",...(getSiteUrl()?{alternates:{canonical:"/crops"}}:{})};
export default function Page(){return <FarmMindView view="/crops" />;}
