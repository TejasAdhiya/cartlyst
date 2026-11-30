import {canManage,sameOrigin} from '@/lib/server';
import {stockVoiceAssistant} from '@/lib/stock-voice';
import {voiceKeys} from '@/lib/web-store-agent';

const headers={'Cache-Control':'no-store'};

export async function GET(request:Request){
 const storeId=new URL(request.url).searchParams.get('store')||'';
 if(!storeId||!await canManage(request,storeId))return Response.json({configured:false},{status:403,headers});
 const keys=voiceKeys();
 return Response.json({configured:!!keys.privateKey&&!!keys.publicKey},{headers});
}

export async function POST(request:Request){
 try{
  sameOrigin(request);
  const {storeId,language}=await request.json() as {storeId?:string;language?:string};
  if(typeof storeId!=='string'||!storeId||!await canManage(request,storeId)){
   return Response.json({error:'Store owner access required.'},{status:403,headers});
  }
  const keys=voiceKeys();
  if(!keys.privateKey||!keys.publicKey)return Response.json({error:'Vapi keys are not set. Add both Vapi keys to enable voice stock updates.'},{status:503,headers});
  return Response.json({publicKey:keys.publicKey,assistant:stockVoiceAssistant(language||'en-IN')},{headers});
 }catch{
  return Response.json({error:'Could not prepare the stock voice session.'},{status:400,headers});
 }
}
