import {admin,adminConfigured,database,login,sameOrigin,secureCookie} from '@/lib/server';

const headers={'Cache-Control':'no-store'};
const maxAttempts=10;
const windowSeconds=300;

export async function GET(req:Request){
 return Response.json({authenticated:await admin(req),configured:adminConfigured()},{headers});
}

export async function POST(req:Request){
 try{
  sameOrigin(req);
  if(!adminConfigured())return Response.json({error:'Admin credentials are not set on this server.'},{status:503,headers});
  const raw=await req.text();
  if(raw.length>1024)return Response.json({error:'Invalid login request.'},{status:400,headers});
  const {username,password}=JSON.parse(raw) as {username?:string;password?:string};
  if(typeof username!=='string'||!username||username.length>64||typeof password!=='string'||!password||password.length>200){
   return Response.json({error:'Enter a valid admin ID and password.'},{status:400,headers});
  }
  if(username!=='admin')return Response.json({error:'Incorrect admin ID or password.'},{status:401,headers});
  const now=Math.floor(Date.now()/1000);
  const db=database();
  const allowed=await db.prepare(`INSERT INTO admin_login_limit(id,attempts,reset_at) VALUES(1,1,?)
   ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END,
    reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END
   WHERE reset_at<=? OR attempts<?`).bind(now+windowSeconds,now,now,now,maxAttempts).run();
  if(!allowed.meta.changes)return Response.json({error:'Too many sign-in attempts. Try again in a few minutes.'},{status:429,headers:{...headers,'Retry-After':String(windowSeconds)}});
  const token=await login(username,password);
  if(!token)return Response.json({error:'Incorrect admin ID or password.'},{status:401,headers});
  await db.prepare('DELETE FROM admin_login_limit WHERE id=1').run();
  return Response.json({authenticated:true},{headers:{...headers,'Set-Cookie':secureCookie(req,'cl_admin',token,86400)}});
 }catch{
  return Response.json({error:'Unable to sign in.'},{status:400,headers});
 }
}

export async function DELETE(req:Request){
 try{
  sameOrigin(req);
  return Response.json({authenticated:false},{headers:{...headers,'Set-Cookie':secureCookie(req,'cl_admin','',0)}});
 }catch{return Response.json({error:'Unable to sign out.'},{status:400,headers});}
}
