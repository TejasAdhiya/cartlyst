import {env} from 'cloudflare:workers';
import {bucket, sameOrigin} from '@/lib/server';
import {callScenarios, type CallScenario} from '@/lib/call-scenarios';
import {generateCallAudio} from '@/lib/call-voice-generator';

const CACHE_VERSION='v1';

function scenarioFrom(value:string|null):CallScenario|null{
 return value&&Object.hasOwn(callScenarios,value)?value as CallScenario:null;
}
function apiKey(){
 const bindings=env as unknown as Record<string,string|undefined>;
 return bindings.OPENAI_API_KEY||process.env.OPENAI_API_KEY||'';
}
function objectKey(scenario:CallScenario,turn:number){return `call-voice/${CACHE_VERSION}/${scenario}/${turn}.mp3`;}
function audioResponse(body:BodyInit){
 return new Response(body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}});
}
async function cachedAudio(key:string){
 try{const item=await bucket().get(key);return item?audioResponse(item.body):null;}catch{return null;}
}
async function hasCachedAudio(key:string){
 try{return !!await bucket().head(key);}catch{return false;}
}

export async function GET(req:Request){
 try{
  sameOrigin(req);
  const url=new URL(req.url),scenario=scenarioFrom(url.searchParams.get('scenario'));
  if(!scenario)return Response.json({error:'Choose a valid call scenario.'},{status:400,headers:{'Cache-Control':'no-store'}});
  if(url.searchParams.get('v')!=='1')return Response.json({error:'This voice version is not available.'},{status:404,headers:{'Cache-Control':'no-store'}});
  const conversation=callScenarios[scenario].conversation;
  if(url.searchParams.get('status')==='1'){
   const cached=await Promise.all(conversation.map((_,turn)=>hasCachedAudio(objectKey(scenario,turn))));
   return Response.json({available:!!apiKey()||cached.every(Boolean),cached:cached.every(Boolean)},{headers:{'Cache-Control':'no-store'}});
  }
  const turnValue=url.searchParams.get('turn');
  if(!turnValue||!/^\d+$/.test(turnValue))return Response.json({error:'Choose a valid call turn.'},{status:400});
  const turn=Number(turnValue),line=conversation[turn];
  if(!line)return Response.json({error:'That call turn does not exist.'},{status:404});
  const key=objectKey(scenario,turn),cached=await cachedAudio(key);
  if(cached)return cached;
  const token=apiKey();
  if(!token)return Response.json({error:'Natural voice is not configured on this server.'},{status:503,headers:{'Cache-Control':'no-store'}});

  let audio:ArrayBuffer;
  try{audio=await generateCallAudio(token,line);}catch{return Response.json({error:'Natural voice generation is temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});}
  try{await bucket().put(key,audio,{httpMetadata:{contentType:'audio/mpeg'}});}catch{/* Keep playback available when persistent cache is not configured. */}
  return audioResponse(audio);
 }catch(error){
  const message=error instanceof Error&&error.message==='Request origin is not allowed.'?error.message:'Natural voice service is temporarily unavailable.';
  return Response.json({error:message},{status:message==='Request origin is not allowed.'?403:503,headers:{'Cache-Control':'no-store'}});
 }
}
