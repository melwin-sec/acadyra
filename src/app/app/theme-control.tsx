"use client";
import {useEffect,useSyncExternalStore} from "react";
type Theme="light"|"dark"|"system";
function readTheme():Theme{
 try{const value=localStorage.getItem("acadyra-theme");return value==="dark"||value==="light"||value==="system"?value:"dark";}catch{return "dark";}
}
function applyTheme(theme:Theme){
 const dark=theme==="dark"||(theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
 document.documentElement.dataset.theme=dark?"dark":"light";
}
function subscribe(notify:()=>void){
 const media=matchMedia("(prefers-color-scheme: dark)");
 function sync(){applyTheme(readTheme());notify();}
 window.addEventListener("storage",sync);window.addEventListener("acadyra-preview-theme",sync);media.addEventListener("change",sync);
 return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("acadyra-preview-theme",sync);media.removeEventListener("change",sync);};
}
export default function ThemeControl(){
 const theme=useSyncExternalStore(subscribe,readTheme,()=>"dark" as Theme);
 return <label className="foundation-theme">Appearance<select id="workspace-appearance" aria-label="Appearance" value={theme} onChange={e=>{const next=e.target.value as Theme;try{localStorage.setItem("acadyra-theme",next);}catch{/* Local preference only. */}applyTheme(next);window.dispatchEvent(new Event("acadyra-preview-theme"));}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>;
}

// Keep system and cross-tab changes live even when Settings is not mounted.
export function ThemeSync(){
 useEffect(()=>{applyTheme(readTheme());return subscribe(()=>{});},[]);
 return null;
}
