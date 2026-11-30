import {database,canManage,sameOrigin} from '@/lib/server';
import {getWebAgent,deleteWebAgent,storeVoiceContext,voiceFingerprint,voiceKeys,syncWebAgent} from '@/lib/web-store-agent';
import {buildAgentPrompt} from '@/lib/store-agent';
import {avatars} from '@/lib/agent-profile';

export async function PATCH(req:Request){
 try{
  sameOrigin(req);
  const {storeId,displayName,avatar,agentId}=await req.json() as {storeId:string;displayName:string;avatar:typeof avatars[number];agentId?:string};
  if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});
  if(typeof displayName!=='string'||displayName.trim().length>40||!/^[\p{L}\p{M}\p{N} .'-]*$/u.test(displayName.trim())||!avatars.includes(avatar)){
   return Response.json({error:'Use up to 40 letters, numbers or simple punctuation for the name.'},{status:400});
  }
  const id=agentId||crypto.randomUUID();
  const result=agentId
   ? await database().prepare("UPDATE web_store_agents SET display_name=?,avatar=? WHERE store_id=? AND id=? AND status!='deleting'").bind(displayName.trim(),avatar,storeId,id).run()
   : await database().prepare('INSERT INTO web_store_agents(id,store_id,display_name,avatar,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(store_id) DO NOTHING').bind(id,storeId,displayName.trim(),avatar,new Date().toISOString()).run();
  if(!result.meta.changes)return Response.json({error:'The store agent changed. Reload this page before saving.'},{status:409});
  return Response.json({id,displayName:displayName.trim(),avatar});
 }catch{return Response.json({error:'Could not save the agent profile.'},{status:400});}
}
export async function GET(req:Request){try{const storeId=new URL(req.url).searchParams.get('store')||'';if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});const {store,products}=await storeVoiceContext(storeId);const agent=await getWebAgent(storeId);const keys=voiceKeys();const profile=agent&&{id:agent.id,display_name:agent.display_name,avatar:agent.avatar,status:agent.status};return Response.json({agent:profile,configured:!!keys.privateKey,webReady:!!keys.publicKey,productCount:products.length,knowledgeCount:products.filter(p=>p.agent_knowledge&&p.agent_knowledge!=='{}').length,stale:!!agent?.snapshot_hash&&agent.snapshot_hash!==await voiceFingerprint(store,products),prompt:buildAgentPrompt(store,products,agent?.synced_at||new Date().toISOString(),true)},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Unable to load the browser agent.'},{status:400});}}
export async function POST(req:Request){try{sameOrigin(req);const {storeId}=await req.json() as {storeId:string};if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});const {credential_hash,...agent}=await syncWebAgent(storeId);return Response.json({agent});}catch{return Response.json({error:'Agent setup could not complete. Check the Vapi private key and try again.'},{status:503});}}

export async function DELETE(req:Request){
 try{
  sameOrigin(req);
  const {storeId,agentId}=await req.json() as {storeId?:string;agentId?:string};
  if(!storeId||!agentId)return Response.json({error:'Select a store agent to delete.'},{status:400});
  if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});
  await deleteWebAgent(storeId,agentId);
  return Response.json({ok:true});
 }catch(error){
  return Response.json({error:error instanceof Error?error.message:'Could not delete the store agent.'},{status:409});
 }
}
