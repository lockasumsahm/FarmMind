import type { Metadata } from "next";
import { FarmMindView } from "@/components/farmmind-app";
export const metadata:Metadata={title:"Field history",description:"Private saved field observations and source-aware comparisons",robots:{index:false,follow:true}};
export default function Page(){return <FarmMindView view="/history" />;}
