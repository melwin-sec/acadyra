"use client";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import Link from "next/link";
export default function FoundationError({reset}:{error:Error&{digest?:string};reset:()=>void}){
 return <main id="foundation-main" className="mx-auto max-w-3xl space-y-4 px-4 py-8">
 <BrandSymbol alt="" />
 <h1 className="text-2xl font-semibold">Unable to load this screen</h1>
 <p role="alert">The workspace encountered an unexpected error. If you submitted a change, check saved records before attempting it again.</p>
 <button className="rounded-lg border px-4 py-2" onClick={reset}>Try loading again</button>
 <Link className="block underline" href="/app">Return to dashboard</Link>
 </main>;
}
