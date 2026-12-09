// Legacy Prisma REST contracts are not routed to the fresh foundation.
function retired(){return Response.json({error:"legacy_api_retired",message:"Use the current ACADYRA student workspace."},{status:410,headers:{"Cache-Control":"no-store"}});}
export const GET=retired;
export const POST=retired;
export const PATCH=retired;
export const PUT=retired;
export const DELETE=retired;
export const OPTIONS=retired;
