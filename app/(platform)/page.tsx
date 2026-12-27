import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
import { getSiteUrl } from "@/lib/site-url";
export const metadata:Metadata={title:"Field intelligence",description:"The FarmMind homepage",...(getSiteUrl()?{alternates:{canonical:"/"}}:{})};
export default function Page(){return <FarmMindView view="/" />;}
