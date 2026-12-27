import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Crop doctor",description:"Photo review and guided crop inspection",...(getSiteUrl()?{alternates:{canonical:"/crop-doctor"}}:{})};
export default function Page(){return <FarmMindView view="/crop-doctor" />;}
