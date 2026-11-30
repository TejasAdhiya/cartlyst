import {database,canManage,sameOrigin} from '@/lib/server';
import {ensureWebAgent,storeVoiceContext,voiceFingerprint,voiceKeys,syncWebAgent} from '@/lib/web-store-agent';
import {buildAgentPrompt} from '@/lib/store-agent';
import {avatars} from '@/lib/agent-profile';

export async function PATCH(req:Request){
 try{
  sameOrigin(req);
  const {storeId,displayName,avatar}=await req.json() as {storeId:string;displayName:string;avatar:typeof avatars[number]};
  if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});
  if(typeof displayName!=='string'||displayName.trim().length>40||!/^[\p{L}\p{M}\p{N} .'-]*$/u.test(displayName.trim())||!avatars.includes(avatar)){
   return Response.json({error:'Use up to 40 letters, numbers or simple punctuation for the name.'},{status:400});
  }
  await ensureWebAgent(storeId);
  await database().prepare('UPDATE web_store_agents SET display_name=?,avatar=? WHERE store_id=?').bind(displayName.trim(),avatar,storeId).run();
  return Response.json({displayName:displayName.trim(),avatar});
 }catch{return Response.json({error:'Could not save the agent profile.'},{status:400});}
}
export async function GET(req:Request){try{const storeId=new URL(req.url).searchParams.get('store')||'';if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});const {store,products}=await storeVoiceContext(storeId);const agent=await ensureWebAgent(storeId);const keys=voiceKeys();const {credential_hash,...profile}=agent;return Response.json({agent:profile,configured:!!keys.privateKey,webReady:!!keys.publicKey,productCount:products.length,knowledgeCount:products.filter(p=>p.agent_knowledge&&p.agent_knowledge!=='{}').length,stale:!!agent.snapshot_hash&&agent.snapshot_hash!==await voiceFingerprint(store,products),prompt:buildAgentPrompt(store,products,agent.synced_at||new Date().toISOString(),true)},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Unable to load the browser agent.'},{status:400});}}
export async function POST(req:Request){try{sameOrigin(req);const {storeId}=await req.json() as {storeId:string};if(!await canManage(req,storeId))return Response.json({error:'Store owner access required.'},{status:403});const {credential_hash,...agent}=await syncWebAgent(storeId);return Response.json({agent});}catch{return Response.json({error:'Agent setup could not complete. Check the Vapi private key and try again.'},{status:503});}}
