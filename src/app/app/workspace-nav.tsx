import Link from "next/link";
import {previewPath} from "@/lib/foundation-preview/config";
import {previewSignOut} from "./actions";

const sections=[{id:"dashboard",label:"Back to foundation preview",suffix:""},{id:"subjects",label:"Manage subjects",suffix:"/subjects"},{id:"timetable",label:"Manage timetable",suffix:"/timetable"},{id:"attendance",label:"Manage attendance",suffix:"/attendance"},{id:"settings",label:"Settings",suffix:"/settings"}] as const;
export function WorkspaceNav({current,history}:{current:typeof sections[number]["id"];history?:string}){
 return <nav aria-label="Foundation navigation" className="foundation-nav">
  {sections.map(s=>s.id===current?<span key={s.id} aria-current="page" className="foundation-current">{s.id==="dashboard"?"Dashboard":s.label}</span>:<Link key={s.id} href={previewPath+s.suffix+(history&&s.id!=="dashboard"&&s.id!=="settings"?"?history="+encodeURIComponent(history):"")}>{s.label}</Link>)}
  {current!=="dashboard"&&<form action={previewSignOut}><button type="submit">Sign out</button></form>}
 </nav>;
}
