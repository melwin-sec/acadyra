import {describe,it,expect} from "vitest";
import {previewConfig,previewCookieOptions,hasPreviewSessionCookie,resumeCookieName,resumeCookieOptions} from "./config";
const ref="a".repeat(20);
const hosted={NODE_ENV:"production",ACADYRA_NATIVE_RUNTIME:"1",ACADYRA_TARGET_ENVIRONMENT:"production",ACADYRA_TARGET_PROJECT_REF:ref,ACADYRA_TARGET_SUPABASE_URL:"https://"+ref+".supabase.co",ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_"+"x".repeat(24),ACADYRA_TARGET_APP_ORIGIN:"https://acadyra-fixture.com"};
describe("native runtime configuration",()=>{
 it("fails closed without explicit configuration",()=>{expect(previewConfig({})).toBeNull();expect(previewConfig({...hosted,ACADYRA_NATIVE_RUNTIME:""})).toBeNull();});
 it("uses project scoped secure cookies",()=>{const c=previewConfig(hosted);expect(c?.mode).toBe("hosted");expect(previewCookieOptions(c!)).toEqual({name:"acadyra-native-"+ref,path:"/app",httpOnly:true,sameSite:"lax",secure:true});expect(hasPreviewSessionCookie(["acadyra-native-"+ref+".0"],c!)).toBe(true);expect(hasPreviewSessionCookie(["acadyra-foundation-preview"],c!)).toBe(false);});
 it("uses a separate persistent root navigation hint, never an auth cookie",()=>{
  const c=previewConfig(hosted)!;
  expect(resumeCookieName(c)).toBe("acadyra-resume-acadyra-native-"+ref);
  expect(resumeCookieOptions(c)).toEqual({path:"/",httpOnly:true,sameSite:"lax",secure:true,maxAge:34560000});
  expect(hasPreviewSessionCookie([resumeCookieName(c)],c)).toBe(false);
  expect(previewCookieOptions(c).path).toBe("/app");
 });
 it("rejects mixed configuration, preview deployment, privileged keys and invalid origins",()=>{for(const override of [{DATABASE_URL:"old"},{ACADYRA_FOUNDATION_PREVIEW:"1"},{VERCEL:"1",VERCEL_ENV:"preview"},{NODE_ENV:"development"},{ACADYRA_TARGET_SUPABASE_PUBLISHABLE_KEY:"sb_secret_fixture"},{ACADYRA_TARGET_SUPABASE_URL:"https://other.supabase.co"},{ACADYRA_TARGET_APP_ORIGIN:"https://site.com/path"},{ACADYRA_TARGET_APP_ORIGIN:"https://127.0.0.1"},{ACADYRA_TARGET_PROJECT_REF:"yydcpkktnfeknzdvzurs",ACADYRA_TARGET_SUPABASE_URL:"https://yydcpkktnfeknzdvzurs.supabase.co"}])expect(previewConfig({...hosted,...override})).toBeNull();});
 it("only permits explicit non-Vercel loopback production-build tests",()=>{const env={NODE_ENV:"production",ACADYRA_FOUNDATION_PREVIEW:"1",ACADYRA_FOUNDATION_URL:"http://127.0.0.1:54321",ACADYRA_FOUNDATION_ANON_KEY:"sb_publishable_fixture"};expect(previewConfig(env)).toBeNull();expect(previewConfig({...env,ACADYRA_NATIVE_LOCAL_BUILD_TEST:"1"})?.mode).toBe("local");expect(previewConfig({...env,ACADYRA_NATIVE_LOCAL_BUILD_TEST:"1",VERCEL:"1"})).toBeNull();});
});

describe("explicit hosted development configuration",()=>{
 const ref="nlhxpjqnydtypwszycsa";
 const dev={NODE_ENV:"development",ACADYRA_HOSTED_DEV:"1",ACADYRA_DEV_PROJECT_REF:ref,ACADYRA_DEV_SUPABASE_URL:"https://"+ref+".supabase.co",ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_"+"x".repeat(24),ACADYRA_DEV_APP_ORIGIN:"http://127.0.0.1:3000"};
 it("uses only the approved project and dedicated development cookie namespace",()=>{
  const c=previewConfig(dev);
  expect(c).toEqual({mode:"hosted-dev",url:dev.ACADYRA_DEV_SUPABASE_URL,key:dev.ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY,origin:dev.ACADYRA_DEV_APP_ORIGIN,cookieName:"acadyra-hosted-dev-"+ref});
  expect(previewCookieOptions(c!)).toEqual({name:"acadyra-hosted-dev-"+ref,path:"/app",httpOnly:true,sameSite:"lax",secure:false});
  expect(hasPreviewSessionCookie(["acadyra-hosted-dev-"+ref+".0"],c!)).toBe(true);
  for(const name of ["acadyra-native-"+ref,"acadyra-native-"+ref+".0","acadyra-foundation-preview","acadyra-hosted-dev-"+ref+"-code-verifier","acadyra-hosted-dev-"+ref+".bad"])expect(hasPreviewSessionCookie([name],c!)).toBe(false);
 });
 it("fails closed for missing or disabled opt-in, partial configuration and alternate projects",()=>{
  for(const name of Object.keys(dev))expect(previewConfig({...dev,[name]:undefined})).toBeNull();
  for(const patch of [{ACADYRA_HOSTED_DEV:"0"},{ACADYRA_HOSTED_DEV:"true"},{ACADYRA_DEV_PROJECT_REF:"yydcpkktnfeknzdvzurs",ACADYRA_DEV_SUPABASE_URL:"https://yydcpkktnfeknzdvzurs.supabase.co"},{ACADYRA_DEV_PROJECT_REF:"a".repeat(20),ACADYRA_DEV_SUPABASE_URL:"https://"+"a".repeat(20)+".supabase.co"},{ACADYRA_DEV_SUPABASE_URL:"https://"+ref+".supabase.co/"},{ACADYRA_DEV_SUPABASE_URL:"http://"+ref+".supabase.co"}])expect(previewConfig({...dev,...patch})).toBeNull();
 });
 it("rejects non-loopback and ambiguous origins",()=>{
  for(const origin of ["http://localhost:3000","http://127.0.0.1:3001","https://127.0.0.1:3000","http://0.0.0.0:3000","http://192.168.1.1:3000","http://127.0.0.1:3000/","http://127.0.0.1:3000@evil.example"])expect(previewConfig({...dev,ACADYRA_DEV_APP_ORIGIN:origin})).toBeNull();
 });
 it("rejects production, CI, cloud deployment and mixed environments",()=>{
  for(const patch of [{NODE_ENV:"production"},{NODE_ENV:"test"},{CI:"true"},{GITHUB_ACTIONS:"true"},{VERCEL:"1"},{VERCEL_ENV:"production"},{VERCEL_URL:"example.com"},{ACADYRA_NATIVE_RUNTIME:"1"},{ACADYRA_TARGET_ENVIRONMENT:"production"},{ACADYRA_TARGET_PROJECT_REF:ref},{ACADYRA_FOUNDATION_PREVIEW:"1"},{ACADYRA_FOUNDATION_URL:"http://127.0.0.1:54321"},{ACADYRA_NATIVE_LOCAL_BUILD_TEST:"1"}])expect(previewConfig({...dev,...patch})).toBeNull();
  expect(previewConfig({...hosted,ACADYRA_HOSTED_DEV:"0"})).toBeNull();
  expect(previewConfig({...hosted,ACADYRA_DEV_PROJECT_REF:ref})).toBeNull();
  expect(previewConfig(hosted)?.mode).toBe("hosted");
  expect(previewCookieOptions(previewConfig(hosted)!).secure).toBe(true);
 });
 it("rejects legacy credentials, direct connections and privileged keys",()=>{
  for(const name of ["DATABASE_URL","MIGRATION_DATABASE_URL","NEXT_PUBLIC_SUPABASE_URL","NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY","NEXT_PUBLIC_SUPABASE_ANON_KEY","NEXT_PUBLIC_SITE_URL","DIRECT_URL","POSTGRES_URL","SUPABASE_DB_PASSWORD","SUPABASE_SERVICE_ROLE_KEY","SUPABASE_SECRET_KEY","NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY","ACADYRA_DEV_SUPABASE_SECRET_KEY"])expect(previewConfig({...dev,[name]:"fixture"})).toBeNull();
  // Construct a deliberately invalid legacy JWT; this is not a signed token.
  const invalidLegacyJwt = [
    Buffer.from(JSON.stringify({alg:"HS256"})).toString("base64url"),
    Buffer.from(JSON.stringify({role:"anon"})).toString("base64url"),
    "fixture",
  ].join(".");
  for(const key of ["sb_secret_fixture",invalidLegacyJwt,"sb_publishable_short","sb_publishable_"+"x".repeat(24)+" "])expect(previewConfig({...dev,ACADYRA_DEV_SUPABASE_PUBLISHABLE_KEY:key})).toBeNull();
 });
});
