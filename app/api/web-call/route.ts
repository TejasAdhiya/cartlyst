import {database,cookie,secureCookie,hash,requestOrigin} from '@/lib/server';
import {getWebAgent,storeVoiceContext,voiceKeys,syncWebAgent} from '@/lib/web-store-agent';
import {agentProfile} from '@/lib/agent-profile';
import {webCallOverrides} from '@/lib/browser-call';
export async function GET(req:Request){try{const id=new URL(req.url).searchParams.get('store')||'';const {store}=await storeVoiceContext(id);const agent=await getWebAgent(id);if(!agent||agent.status==='deleting')return Response.json({error:'This store has no available agent.'},{status:404});return Response.json({store:{id:store.id,name:store.name,...agentProfile(agent.display_name,agent.avatar)},agentId:agent.id,status:agent.status,configured:!!voiceKeys().publicKey&&!!voiceKeys().privateKey},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Store not found.'},{status:404});}}
export async function POST(req:Request){const session=cookie(req,'cl_web_voice')||crypto.randomUUID();const headers={'Cache-Control':'no-store','Set-Cookie':secureCookie(req,'cl_web_voice',session,7776000)};try{
 if(req.headers.get('origin')!==requestOrigin(req))return Response.json({error:'Start calls inside Cartlyst.'},{status:403,headers});
 const raw=await req.text();if(raw.length>1024)return Response.json({error:'Invalid call request.'},{status:400,headers});const body=JSON.parse(raw) as {storeId:string;consent:boolean;invitationId?:string};
 if(body.consent!==true)return Response.json({error:'Allow a browser voice session to start the call.'},{status:400,headers});
 let agent=await getWebAgent(body.storeId);if(!agent||agent.status==='deleting')return Response.json({error:'This store has no available agent.'},{status:404,headers});
 const keys=voiceKeys();if(!keys.publicKey||!keys.privateKey)return Response.json({error:'Browser calling needs the Vapi public key on this server. Your store agent can be prepared while it is configured.'},{status:503,headers});
 const {store,products}=await storeVoiceContext(body.storeId);const sessionHash=await hash(session);const now=new Date();
 if(body.invitationId){const claimed=await database().prepare("UPDATE web_call_invites SET status='accepted' WHERE id=? AND store_id=? AND status='ringing' AND expires_at>? AND presence_id IN(SELECT id FROM web_call_presence WHERE session_hash=?)").bind(body.invitationId,body.storeId,now.toISOString(),sessionHash).run();if(!claimed.meta.changes)return Response.json({error:'This incoming call expired or was already answered.'},{status:409,headers});}
 const reserved=await database().prepare(`INSERT INTO web_call_attempts(id,store_id,session_hash,created_at) SELECT ?,?,?,? WHERE
 (SELECT COUNT(*) FROM web_call_attempts WHERE session_hash=? AND created_at>?)<20 AND
 (SELECT COUNT(*) FROM web_call_attempts WHERE created_at>?)<120`).bind(crypto.randomUUID(),body.storeId,sessionHash,now.toISOString(),sessionHash,new Date(now.getTime()-3600000).toISOString(),new Date(now.getTime()-86400000).toISOString()).run();
 if(!reserved.meta.changes)return Response.json({error:'Voice call limit reached. Please try again later.'},{status:429,headers});
 if(!agent.assistant_id||agent.status!=='ready'||agent.credential_hash!==await hash(keys.privateKey))agent=await syncWebAgent(body.storeId);
 const conversationId=crypto.randomUUID();
 const prepared=await database().prepare(`INSERT INTO web_conversations(id,store_id,session_hash,assistant_id,created_at,product_snapshot)
  SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM web_store_agents WHERE id=? AND status='ready')`).bind(conversationId,body.storeId,sessionHash,agent.assistant_id,now.toISOString(),JSON.stringify(products.map(p=>({id:p.id,name:p.name,category:p.category,quantity:p.quantity}))),agent.id).run();
 if(!prepared.meta.changes)return Response.json({error:'This store has no available agent.'},{status:404,headers});
 return Response.json({publicKey:keys.publicKey,assistantId:agent.assistant_id,agentId:agent.id,conversationId,assistantOverrides:webCallOverrides({...store,agentName:agent.display_name},products,now.toISOString(),!!body.invitationId)},{headers});
 }catch{return Response.json({error:'Unable to prepare your store call. Please try again.'},{status:503,headers});}}
