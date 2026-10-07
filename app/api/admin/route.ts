import {admin,login,sameOrigin,secureCookie,failure} from '@/lib/server';
export async function GET(req:Request){try{return Response.json({authenticated:await admin(req)});}catch{return Response.json({authenticated:false});}}
export async function POST(req:Request){try{sameOrigin(req);const body=await req.json();const password=(body as Record<string,unknown>)?.password;if(typeof password!=='string'||password.length>200)return Response.json({error:'Invalid password.'},{status:400});const token=await login(password);if(!token)return Response.json({error:'That password is incorrect.'},{status:401});return Response.json({authenticated:true},{headers:{'Set-Cookie':secureCookie(req,'cl_admin',token,86400)}});}catch(e){return failure(e);}}
export async function DELETE(req:Request){try{sameOrigin(req);return Response.json({authenticated:false},{headers:{'Set-Cookie':secureCookie(req,'cl_admin','',0)}});}catch(e){return failure(e);}}

