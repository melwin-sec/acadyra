// Native application configuration. No Prisma, database URL, or privileged keys.
export type NativeConfig={mode:"local"|"hosted"|"hosted-dev";url:string;key:string;origin:string;cookieName:string};
const LEGACY_REF="yydcpkktnfeknzdvzurs";
const HOSTED_FIELDS=["ACADYRA_TARGET_ENVIRONMENT","ACADYRA_TARGET_PROJECT_REF","ACADYRA_TARGET_SUPABASE_URL","ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY","ACADYRA_TARGET_APP_ORIGIN"];
const LOCAL_FIELDS=["ACADYRA_FOUNDATION_PREVIEW","ACADYRA_FOUNDATION_URL","ACADYRA_FOUNDATION_ANON_KEY","ACADYRA_FOUNDATION_ORIGIN","ACADYRA_NATIVE_LOCAL_BUILD_TEST"];
const LEGACY_FIELDS=["DATABASE_URL","MIGRATION_DATABASE_URL","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY","NEXT_PUBLIC_SITE_URL"];
const DEV_REF="nlhxpjqnydtypwszycsa";
const DEV_ORIGIN="http://127.0.0.1:3000";
const DEV_FIELDS=["ACADYRA_HOSTED_DEV","ACADYRA_DEV_PROJECT_REF","ACADYRA_DEV_SUPABASE_URL","ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY","ACADYRA_DEV_APP_ORIGIN"];
const PRIVILEGED_FIELDS=["DIRECT_URL","DIRECT_DATABASE_URL","POSTGRES_URL","POSTGRES_PRISMA_URL","POSTGRES_URL_NON_POOLING","SUPABASE_DB_URL","SUPABASE_DB_PASSWORD","SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEY","SUPABASE_JWT_SECRET","NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY","NEXT_PUBLIC_SUPABASE_SECRET_KEY","ACADYRA_TARGET_SUPABASE_SERVICE_ROLE_KEY","ACADYRA_DEV_SUPABASE_SERVICE_ROLE_KEY","ACADYRA_DEV_SUPABASE_SECRET_KEY"];
const CLOUD_FIELDS=["CI","GITHUB_ACTIONS","VERCEL","VERCEL_ENV","VERCEL_URL","VERCEL_TARGET_ENV","VERCEL_PROJECT_PRODUCTION_URL"];
function validHttpsOrigin(value:string|undefined):value is string{
 if(!value||value.length>253)return false;
 try{
  const u=new URL(value), labels=u.hostname.split(".");
  return u.protocol==="https:"&&value==="https://"+u.hostname&&labels.length>=2&&
   labels.every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))&&
   /^[a-z][a-z0-9-]+$/.test(labels[labels.length-1])&&
   !/\.(localhost|local|internal|invalid|test|example|supabase\.co)$/.test(u.hostname);
 }catch{return false;}
}
function localKey(key:string){
 if(key.startsWith("sb_publishable_"))return true;
 try{
  const parts=key.split(".");
  return parts.length===3&&JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8")).role==="anon";
 }catch{return false;}
}
export function previewConfig(env:Record<string,string|undefined>):NativeConfig|null{
 // Hosted development is intentionally separate from production and disposable local tests.
 // It targets the approved fresh project only. No implicit fallbacks or privileged keys.
 if(DEV_FIELDS.some(k=>!!env[k])){
  if(env.ACADYRA_HOSTED_DEV!=="1"||env.NODE_ENV!=="development"||
     env.ACADYRA_NATIVE_RUNTIME||CLOUD_FIELDS.some(k=>!!env[k])||
     [...HOSTED_FIELDS,...LOCAL_FIELDS,...LEGACY_FIELDS,...PRIVILEGED_FIELDS].some(k=>!!env[k]))return null;
  const ref=env.ACADYRA_DEV_PROJECT_REF,url=env.ACADYRA_DEV_SUPABASE_URL,key=env.ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY,origin=env.ACADYRA_DEV_APP_ORIGIN;
  if(ref!==DEV_REF||url!=="https://"+DEV_REF+".supabase.co"||origin!==DEV_ORIGIN||
     !key||!/^sb_publishable_[A-Za-z0-9_-]{16,256}$/.test(key))return null;
  return {mode:"hosted-dev",url,key,origin,cookieName:"acadyra-hosted-dev-"+ref};
 }
 // Explicit hosted opt-in. Never fall back to legacy config or local settings.
 if(env.ACADYRA_NATIVE_RUNTIME==="1"){
  if(env.NODE_ENV!=="production"||env.ACADYRA_TARGET_ENVIRONMENT!=="production"||
    (env.VERCEL&&env.VERCEL_ENV!=="production")||LOCAL_FIELDS.some(k=>!!env[k])||LEGACY_FIELDS.some(k=>!!env[k]))return null;
  const ref=env.ACADYRA_TARGET_PROJECT_REF,url=env.ACADYRA_TARGET_SUPABASE_URL,key=env.ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY,origin=env.ACADYRA_TARGET_APP_ORIGIN;
  if(!ref||!/^[a-z0-9]{20}$/.test(ref)||ref===LEGACY_REF||url!=="https://"+ref+".supabase.co"||
     !key||!/^sb_publishable_[A-Za-z0-9_-]{16,256}$/.test(key)||!validHttpsOrigin(origin))return null;
  return {mode:"hosted",url,key,origin,cookieName:"acadyra-native-"+ref};
 }
 if(env.ACADYRA_NATIVE_RUNTIME||env.VERCEL||HOSTED_FIELDS.some(k=>!!env[k])||env.ACADYRA_FOUNDATION_PREVIEW!=="1")return null;
 if(env.NODE_ENV!=="development"&&!(env.NODE_ENV==="production"&&env.ACADYRA_NATIVE_LOCAL_BUILD_TEST==="1"))return null;
 const url=env.ACADYRA_FOUNDATION_URL,key=env.ACADYRA_FOUNDATION_ANON_KEY;
 if(url!=="http://127.0.0.1:54321"&&url!=="http://localhost:54321")return null;
 if(!key||!localKey(key))return null;
 const origin=env.ACADYRA_FOUNDATION_ORIGIN??"http://localhost:3000";
 if(origin!=="http://localhost:3000"&&origin!=="http://127.0.0.1:3000")return null;
 return {mode:"local",url,key,origin,cookieName:"acadyra-foundation-preview"};
}
export const previewPath="/app";
export function previewCookieOptions(config:NativeConfig){
 return {name:config.cookieName,path:previewPath,httpOnly:true,sameSite:"lax" as const,secure:config.mode==="hosted"};
}
export function hasPreviewSessionCookie(names:string[],config?:NativeConfig){
 const base=config?.cookieName??"acadyra-foundation-preview";
 return names.some(name=>name===base||(name.startsWith(base+".")&&/^\d+$/.test(name.slice(base.length+1))));
}

// A non-secret navigation preference, never a session or authorization token.
export function resumeCookieName(config:NativeConfig){
 return "acadyra-resume-"+config.cookieName;
}
export function resumeCookieOptions(config:NativeConfig){
 return {path:"/",httpOnly:true,sameSite:"lax" as const,secure:config.mode==="hosted",maxAge:60*60*24*400};
}
