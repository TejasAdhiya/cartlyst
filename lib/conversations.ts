import {database} from './server';
import {voiceKeys} from './web-store-agent';
import {parseProviderCall,type Conversation} from './conversation-insights';
export type ConversationRow=Omit<Conversation,'messages'|'product_snapshot'>&{session_hash:string;assistant_id:string;vapi_call_id:string|null;synced_at:string;messages:string;product_snapshot:string};
export function publicConversation(row:ConversationRow):Conversation {return {id:row.id,store_id:row.store_id,store_name:row.store_name,status:row.status,created_at:row.created_at,started_at:row.started_at,ended_at:row.ended_at,duration_seconds:row.duration_seconds,messages:JSON.parse(row.messages),end_reason:row.end_reason,product_snapshot:JSON.parse(row.product_snapshot)};}
export async function providerCall(id:string){if(!/^[a-f\d-]{36}$/i.test(id))throw new Error('Invalid call ID.');const response=await fetch('https://api.vapi.ai/call/'+id,{headers:{Authorization:'Bearer '+voiceKeys().privateKey},signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('Call details are not ready yet.');return await response.json() as Record<string,unknown>;}
export function validatedProviderCall(row:ConversationRow,data:Record<string,unknown>){
 if(data.assistantId!==row.assistant_id||data.type!=='webCall')throw new Error('The call does not belong to this store agent.');
 const providerCreated=Date.parse(String(data.createdAt||data.startedAt||''));const prepared=Date.parse(row.created_at);
 if(!Number.isFinite(providerCreated)||providerCreated<prepared-30000||providerCreated>prepared+15*60000)throw new Error('The call does not match this browser session.');
 return parseProviderCall(data);
}
export async function syncConversation(row:ConversationRow,call?:Record<string,unknown>){
 if(!row.vapi_call_id&&!call)return;
 const data=call||await providerCall(row.vapi_call_id!);
 const parsed=validatedProviderCall(row,data);
 await database().prepare('UPDATE web_conversations SET status=?,started_at=?,ended_at=?,duration_seconds=?,messages=?,end_reason=?,synced_at=? WHERE id=?').bind(parsed.status,parsed.started,parsed.ended,parsed.duration,JSON.stringify(parsed.messages),parsed.reason,new Date().toISOString(),row.id).run();
}
