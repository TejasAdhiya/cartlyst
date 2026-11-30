import {agentProfile} from './agent-profile';
import {env} from 'cloudflare:workers';
import {database,hash} from './server';
import {assistantConfig,type AgentStore,type AgentProduct} from './store-agent';
export type WebAgent={id:string;store_id:string;assistant_id:string|null;status:string;snapshot_hash:string;display_name:string;avatar:string;credential_hash:string;synced_at:string;updated_at:string};
export function voiceKeys(){const bindings=env as unknown as Record<string,string>;const privateKey=bindings.VAPI_PRIVATE_API_KEY||process.env.VAPI_PRIVATE_API_KEY||'';const candidate=bindings.VAPI_PUBLIC_KEY||process.env.VAPI_PUBLIC_KEY||'';return {privateKey,publicKey:candidate!==privateKey?candidate:''};}
export async function storeVoiceContext(id:string){const store=await database().prepare('SELECT id,name,retailer,city,address FROM stores WHERE id=?').bind(id).first<Omit<AgentStore,'phone'>>();if(!store)throw new Error('Store not found.');const products=(await database().prepare('SELECT id,name,sku,category,quantity,price,offer,agent_knowledge FROM products WHERE store_id=? ORDER BY sku,name').bind(id).all<AgentProduct>()).results;return {store:{...store,phone:''},products};}
export async function voiceFingerprint(store:AgentStore,products:AgentProduct[]){return hash(JSON.stringify({store,products}));}
export function getWebAgent(storeId:string){
 return database().prepare('SELECT * FROM web_store_agents WHERE store_id=?').bind(storeId).first<WebAgent>();
}
async function vapi(path:string,method:string,body?:unknown):Promise<Record<string,unknown>>{const token=voiceKeys().privateKey;if(!token)throw new Error('Browser voice service is not configured.');const r=await fetch('https://api.vapi.ai'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});if(!r.ok)throw Object.assign(new Error('Vapi could not configure this store agent. Please try again.'),{status:r.status});return method==='DELETE'?{}:r.json() as Promise<Record<string,unknown>>;}
export async function syncWebAgent(storeId:string){
 const {store,products}=await storeVoiceContext(storeId);const agent=await getWebAgent(storeId);if(!agent||agent.status==='deleting')throw new Error('This store has no available agent.');const now=new Date().toISOString();
 const locked=await database().prepare("UPDATE web_store_agents SET status='syncing',updated_at=? WHERE store_id=? AND id=? AND status!='deleting' AND (status!='syncing' OR updated_at<?)").bind(now,storeId,agent.id,new Date(Date.now()-180000).toISOString()).run();if(!locked.meta.changes)throw new Error('Agent setup is already running. Please wait.');
 try{const config={...assistantConfig({...store,agentName:agentProfile(agent.display_name,agent.avatar).displayName},products,now),name:('Cartlyst Web '+agent.id).slice(0,40)};let id=agent.assistant_id;
 if(id){try{await vapi('/assistant/'+id,'PATCH',config);}catch(error){if(![403,404].includes((error as {status?:number}).status||0))throw error;id=null;}}
 if(!id){const list=await vapi('/assistant','GET') as unknown as {id:string;name:string}[];if(!Array.isArray(list))throw new Error('Unable to check existing agents.');const matches=list.filter(a=>a.name===config.name);if(matches.length>1)throw new Error('Duplicate store agents need administrator attention.');id=matches[0]?.id||String((await vapi('/assistant','POST',config)).id||'');if(!id)throw new Error('Assistant creation was not confirmed.');if(matches.length)await vapi('/assistant/'+id,'PATCH',config);await database().prepare('UPDATE web_store_agents SET assistant_id=? WHERE store_id=?').bind(id,storeId).run();}
 await database().prepare("UPDATE web_store_agents SET status='ready',snapshot_hash=?,synced_at=?,updated_at=?,credential_hash=? WHERE store_id=?").bind(await voiceFingerprint(store,products),now,now,await hash(voiceKeys().privateKey),storeId).run();return (await getWebAgent(storeId))!;
 }catch(e){await database().prepare("UPDATE web_store_agents SET status='error',updated_at=? WHERE store_id=?").bind(new Date().toISOString(),storeId).run();throw e;}
}

export async function deleteWebAgent(storeId:string,agentId:string){
 const db=database();
 const agent=await getWebAgent(storeId);
 if(!agent)return;
 if(agent.id!==agentId)throw new Error('The store agent changed. Reload this page before deleting.');
 const now=new Date().toISOString();
 const stale=new Date(Date.now()-180000).toISOString();
 const locked=await db.prepare(`UPDATE web_store_agents SET status='deleting',updated_at=?
  WHERE store_id=? AND id=? AND updated_at=? AND (status NOT IN ('syncing','deleting') OR updated_at<?)`).bind(now,storeId,agentId,agent.updated_at,stale).run();
 if(!locked.meta.changes)throw new Error('The agent is busy. Try again shortly.');
 try{
  if(agent.assistant_id){
   try{await vapi('/assistant/'+encodeURIComponent(agent.assistant_id),'DELETE');}
   catch(error){
    if((error as {status?:number}).status!==404)throw new Error('Vapi could not delete this assistant. Check the configured Vapi account and try again.');
   }
  }
 }catch(error){
  const status=agent.status==='deleting'||agent.status==='syncing'?'error':agent.status;
  await db.prepare("UPDATE web_store_agents SET status=?,updated_at=? WHERE store_id=? AND id=? AND status='deleting'").bind(status,new Date().toISOString(),storeId,agentId).run();
  throw error;
 }
  await db.batch([
   db.prepare("UPDATE web_call_invites SET status='declined' WHERE store_id=? AND status='ringing'").bind(storeId),
   db.prepare("DELETE FROM web_store_agents WHERE store_id=? AND id=? AND status='deleting'").bind(storeId,agentId),
  ]);
}
