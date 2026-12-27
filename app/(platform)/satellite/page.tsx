import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Satellite imagery",description:"Browse dated Sentinel-2 and Landsat scenes",...(getSiteUrl()?{alternates:{canonical:"/satellite"}}:{})};
export default function Page(){return <FarmMindView view="/satellite" />;}
