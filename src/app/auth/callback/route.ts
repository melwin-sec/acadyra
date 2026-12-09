// Obsolete callback from the deleted legacy project. Never forward tokens or codes.
export function GET(){
 return new Response("This authentication link is no longer supported. Request a new link from ACADYRA.",{status:410,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
