import {database,cookie,secureCookie,hash,canManage,requestOrigin} from '@/lib/server';
import {voiceKeys} from '@/lib/web-store-agent';
const since=()=>new Date(Date.now()-45000).toISOString();
export async function GET(req:Request){try{const storeId=new URL(req.url).searchParams.get('store');const db=database();if(storeId){if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});const visitors=await db.prepare('SELECT id,last_seen FROM web_call_presence WHERE store_id=? AND last_seen>? ORDER BY last_seen DESC LIMIT 20').bind(storeId,since()).all();return Response.json({visitors:visitors.results},{headers:{'Cache-Control':'no-store'}});}
 const session=cookie(req,'cl_web_voice');if(!session)return Response.json({invitation:null});const sessionHash=await hash(session);
 await db.prepare('UPDATE web_call_presence SET last_seen=? WHERE session_hash=?').bind(new Date().toISOString(),sessionHash).run();
 const invitation=await db.prepare("SELECT i.id,i.store_id AS storeId,s.name AS storeName,i.expires_at AS expiresAt FROM web_call_invites i JOIN web_call_presence p ON p.id=i.presence_id JOIN stores s ON s.id=i.store_id JOIN web_store_agents a ON a.store_id=s.id AND a.status!='deleting' WHERE p.session_hash=? AND i.status='ringing' AND i.expires_at>? ORDER BY i.created_at LIMIT 1").bind(sessionHash,new Date().toISOString()).first();return Response.json({invitation},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Incoming calls are temporarily unavailable.'},{status:503});}}
export async function POST(req:Request){const session=cookie(req,'cl_web_voice')||crypto.randomUUID();const headers={'Cache-Control':'no-store','Set-Cookie':secureCookie(req,'cl_web_voice',session,7776000)};try{
 if(req.headers.get('origin')!==requestOrigin(req))return Response.json({error:'Use incoming calls inside Cartlyst.'},{status:403,headers});const raw=await req.text();if(raw.length>1024)return Response.json({error:'Invalid incoming call request.'},{status:400,headers});
 const body=JSON.parse(raw) as {action:string;storeId?:string;presenceId?:string;invitationId?:string};const db=database();const sessionHash=await hash(session);
 if(body.action==='decline'){await db.prepare("UPDATE web_call_invites SET status='declined' WHERE id=? AND presence_id IN(SELECT id FROM web_call_presence WHERE session_hash=?)").bind(body.invitationId||'',sessionHash).run();return Response.json({ok:true},{headers});}
 if(body.action==='unsubscribe'){await db.batch([db.prepare("UPDATE web_call_invites SET status='declined' WHERE presence_id IN(SELECT id FROM web_call_presence WHERE session_hash=?)").bind(sessionHash),db.prepare('UPDATE web_call_presence SET last_seen=? WHERE session_hash=?').bind('1970-01-01T00:00:00.000Z',sessionHash)]);return Response.json({ok:true},{headers});}
 if(!voiceKeys().publicKey)return Response.json({error:'Browser calling needs the Vapi public key configured before incoming calls can be requested.'},{status:503,headers});
 const store=await db.prepare("SELECT s.id,s.name FROM stores s JOIN web_store_agents a ON a.store_id=s.id AND a.status!='deleting' WHERE s.id=?").bind(body.storeId||'').first<{id:string;name:string}>();if(!store)return Response.json({error:'Store not found.'},{status:404,headers});
 let presenceId=body.presenceId||'';const now=new Date().toISOString();
 if(body.action==='request-ring'){const id=crypto.randomUUID();await db.prepare('INSERT INTO web_call_presence(id,session_hash,store_id,last_seen) VALUES(?,?,?,?) ON CONFLICT(session_hash,store_id) DO UPDATE SET last_seen=excluded.last_seen').bind(id,sessionHash,store.id,now).run();presenceId=(await db.prepare('SELECT id FROM web_call_presence WHERE session_hash=? AND store_id=?').bind(sessionHash,store.id).first<{id:string}>())!.id;}
 else if(body.action==='ring-customer'){if(!await canManage(req,store.id))return Response.json({error:'Store owner access required.'},{status:403,headers});const active=await db.prepare('SELECT id FROM web_call_presence WHERE id=? AND store_id=? AND last_seen>?').bind(presenceId,store.id,since()).first();if(!active)return Response.json({error:'This customer is no longer available for an in-app call.'},{status:409,headers});}
 else return Response.json({error:'Choose a valid call action.'},{status:400,headers});
 const id=crypto.randomUUID();const expires=new Date(Date.now()+30000).toISOString();
 const insert=await db.prepare(`INSERT INTO web_call_invites(id,presence_id,store_id,created_at,expires_at) SELECT ?,?,?,?,? WHERE
 EXISTS(SELECT 1 FROM web_store_agents WHERE store_id=? AND status!='deleting') AND
 (SELECT COUNT(*) FROM web_call_invites WHERE presence_id=? AND created_at>?)=0 AND
 (SELECT COUNT(*) FROM web_call_invites WHERE store_id=? AND created_at>?)<20`).bind(id,presenceId,store.id,now,expires,store.id,presenceId,new Date(Date.now()-60000).toISOString(),store.id,new Date(Date.now()-3600000).toISOString()).run();
 if(!insert.meta.changes)return Response.json({error:'Please wait before requesting another incoming call.'},{status:429,headers});
 return Response.json({invitation:{id,storeId:store.id,storeName:store.name,expiresAt:expires}},{status:201,headers});
 }catch{return Response.json({error:'Unable to request an incoming call.'},{status:503,headers});}}
