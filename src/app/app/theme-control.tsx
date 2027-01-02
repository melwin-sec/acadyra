"use client";
import {useEffect,useSyncExternalStore} from "react";
type Theme="light"|"dark"|"system";
// A blocked storage write must not immediately undo the selected appearance.
// This fallback is document-local; it never persists private or account data.
let temporaryTheme:Theme|null=null;
function readTheme():Theme{
 if(temporaryTheme!==null)return temporaryTheme;
 try{const value=localStorage.getItem("acadyra-theme");return value==="dark"||value==="light"||value==="system"?value:"dark";}catch{return "dark";}
}
function applyTheme(theme:Theme){
 const dark=theme==="dark"||(theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
 document.documentElement.dataset.theme=dark?"dark":"light";
}
function subscribe(notify:()=>void){
 const media=matchMedia("(prefers-color-scheme: dark)");
 function sync(){applyTheme(readTheme());notify();}
 function storageChanged(event:StorageEvent){if(event.key==="acadyra-theme"||event.key===null){temporaryTheme=null;sync();}}
 window.addEventListener("storage",storageChanged);window.addEventListener("acadyra-preview-theme",sync);media.addEventListener("change",sync);
 return ()=>{window.removeEventListener("storage",storageChanged);window.removeEventListener("acadyra-preview-theme",sync);media.removeEventListener("change",sync);};
}
// External store writes happen only in the user's change event, never in render.
function chooseTheme(next:Theme){
 try{localStorage.setItem("acadyra-theme",next);temporaryTheme=null;}catch{temporaryTheme=next;}
 applyTheme(next);window.dispatchEvent(new Event("acadyra-preview-theme"));
}
export default function ThemeControl(){
 const theme=useSyncExternalStore(subscribe,readTheme,()=>"dark" as Theme);
 return <fieldset id="workspace-appearance" className="settings-theme-options">
  <legend className="sr-only">Appearance</legend>
  {(["light","dark","system"] as const).map(mode=><label key={mode} className="settings-theme-option">
    <input type="radio" name="appearance" value={mode} checked={theme===mode} onChange={()=>chooseTheme(mode)}/>
    <span>{mode==="light"?"Light":mode==="dark"?"Dark":"System"}</span>
  </label>)}
 </fieldset>;
}

// Keep system and cross-tab changes live even when Settings is not mounted.
export function ThemeSync(){
 useEffect(()=>{applyTheme(readTheme());return subscribe(()=>{});},[]);
 return null;
}

// Landing uses the same storage, fallback, system preference and notifications
// as Settings. No independent theme state or browser reload.
function readEffectiveTheme(): "light"|"dark" {
 const preference=readTheme();
 return preference==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):preference;
}
export function LandingAppearanceToggle({className}:{className:string}){
 const current=useSyncExternalStore(subscribe,readEffectiveTheme,()=>"dark" as const);
 const next=current==="dark"?"light":"dark";
 return <button type="button" className={className} aria-label={`Switch to ${next} appearance`} title="Switch appearance" onClick={()=>chooseTheme(next)}>
   <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {current==="dark"?<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></>:<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>}
   </svg>
 </button>;
}
