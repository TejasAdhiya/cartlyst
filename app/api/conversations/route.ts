import {database,cookie,hash,canManage,requestOrigin} from '@/lib/server';
import {providerCall,publicConversation,syncConversation,validatedProviderCall,type ConversationRow} from '@/lib/conversations';
import {conversationInsights,mentionedProducts} from '@/lib/conversation-insights';
const headers={'Cache-Control':'no-store'};
export async function GET(req:Request){try{
 const url=new URL(req.url),store=url.searchParams.get('store')||'',retailer=url.searchParams.get('scope')==='retailer';const days=[7,30,90].includes(Number(url.searchParams.get('days')))?Number(url.searchParams.get('days')):30;
 if(retailer&&(!store||!await canManage(req,store)))return Response.json({error:'Store owner access required.'},{status:403,headers});
 const session=cookie(req,'cl_web_voice');if(!retailer&&!session)return Response.json({calls:[],hasMore:false},{headers});
 const since=new Date();since.setUTCHours(0,0,0,0);since.setUTCDate(since.getUTCDate()-days+1);
 const condition=retailer?'c.store_id=?':'c.session_hash=?'+(store?' AND c.store_id=?':'');
 const args=retailer?[store]:[await hash(session),...(store?[store]:[])];
 let rows=(await database().prepare(`SELECT c.*,s.name store_name FROM web_conversations c JOIN stores s ON s.id=c.store_id WHERE ${condition} AND c.created_at>=? ORDER BY c.created_at DESC LIMIT 2001`).bind(...args,since.toISOString()).all<ConversationRow>()).results;
 // Poll the provider only for pending records, with a per-record cooldown.
 const pending=rows.filter(r=>r.vapi_call_id&&Date.now()-Date.parse(r.synced_at||r.created_at)>15000&&(r.status!=='ended'||r.messages==='[]'&&Date.now()-Date.parse(r.ended_at||r.created_at)<900000)).slice(0,4);
 await Promise.allSettled(pending.map(async row=>{const lock=await database().prepare('UPDATE web_conversations SET synced_at=? WHERE id=? AND synced_at=?').bind(new Date().toISOString(),row.id,row.synced_at).run();if(lock.meta.changes)await syncConversation(row);}));
 if(pending.length)rows=(await database().prepare(`SELECT c.*,s.name store_name FROM web_conversations c JOIN stores s ON s.id=c.store_id WHERE ${condition} AND c.created_at>=? ORDER BY c.created_at DESC LIMIT 2001`).bind(...args,since.toISOString()).all<ConversationRow>()).results;
 const hasMore=rows.length>2000;const calls=rows.slice(0,2000).map(publicConversation);
 return Response.json({calls:calls.map(c=>({...c,mentioned_products:mentionedProducts(c.messages,c.product_snapshot).map(p=>p.name),product_snapshot:[]})),hasMore,...(retailer?{insights:conversationInsights(calls,days)}:{})},{headers});
 }catch{return Response.json({error:'Conversation history is temporarily unavailable.'},{status:503,headers});}}
export async function POST(req:Request){try{
 if(req.headers.get('origin')!==requestOrigin(req))return Response.json({error:'Request must come from Cartlyst.'},{status:403,headers});
 const raw=await req.text();if(raw.length>1024)return Response.json({error:'Invalid request.'},{status:400,headers});const body=JSON.parse(raw) as {id:string;callId?:string;action:string};
 const session=cookie(req,'cl_web_voice');if(!session)return Response.json({error:'Call session required.'},{status:403,headers});
 const row=await database().prepare('SELECT * FROM web_conversations WHERE id=? AND session_hash=?').bind(body.id,await hash(session)).first<ConversationRow>();if(!row)return Response.json({error:'Conversation not found.'},{status:404,headers});
 if(body.action==='attach'&&body.callId){
  if(row.vapi_call_id&&row.vapi_call_id!==body.callId)return Response.json({error:'Call already attached.'},{status:409,headers});
  const call=await providerCall(body.callId);
  // Validate provider identity and time before persisting the unique association.
  validatedProviderCall(row,call);
  await database().prepare('UPDATE web_conversations SET vapi_call_id=? WHERE id=? AND (vapi_call_id IS NULL OR vapi_call_id=?)').bind(body.callId,row.id,body.callId).run();
  await syncConversation(row,call);
 }else if(body.action==='sync'){
  if(!row.vapi_call_id)return Response.json({pending:true},{status:202,headers});
  if(row.synced_at&&Date.now()-Date.parse(row.synced_at)<3000)return Response.json({pending:row.status!=='ended'},{headers});
  await syncConversation(row);
 }else return Response.json({error:'Unknown action.'},{status:400,headers});
 return Response.json({saved:true},{headers});
 }catch{return Response.json({error:'Call details are still processing. Refresh history shortly.'},{status:503,headers});}}
