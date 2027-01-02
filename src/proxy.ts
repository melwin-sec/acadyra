import { NextResponse, type NextRequest } from "next/server";
import { refreshPreview } from "@/lib/foundation-preview/refresh";

export async function proxy(request:NextRequest){
 if(request.nextUrl.pathname==="/foundation-preview"||request.nextUrl.pathname.startsWith("/foundation-preview/")){
  return new NextResponse("The local preview has moved to /app.",{status:410,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
 }
 return refreshPreview(request);
}
export const config={matcher:["/","/app/:path*","/foundation-preview/:path*"]};
