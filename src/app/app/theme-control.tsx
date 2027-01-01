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
