import {beforeEach,describe,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>({
 config:vi.fn(),
 client:vi.fn(),
 redirect:vi.fn((path:string)=>{throw new Error(path);}),
}));
vi.mock("next/navigation",()=>({redirect:mocks.redirect}));
vi.mock("@/lib/foundation-preview/config",()=>({previewConfig:mocks.config,previewPath:"/app"}));
vi.mock("@/lib/foundation-preview/server",()=>({previewClient:mocks.client,verifiedPreviewUser:vi.fn()}));
import {previewSignIn,previewRegister,previewRecover,previewUpdatePassword} from "./actions";

describe("hosted Google-only server actions",()=>{
 beforeEach(()=>{vi.clearAllMocks();});
 for(const mode of ["hosted","hosted-dev",null] as const){
  it("rejects email actions before obtaining a client: "+mode,async()=>{
   mocks.config.mockReturnValue(mode===null?null:{mode});
   for(const action of [previewSignIn,previewRegister,previewRecover,previewUpdatePassword]){
    await expect(action(new FormData())).rejects.toThrow("/app?error=google_only");
   }
   expect(mocks.client).not.toHaveBeenCalled();
  });
 }
});
