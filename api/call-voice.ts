import {callScenarios, type CallScenario} from '../lib/call-scenarios';
import {generateCallAudio} from '../lib/call-voice-generator';

const voiceVersion='1';
const audioHeaders={
 'Content-Type':'audio/mpeg',
 'Cache-Control':'public, max-age=31536000, immutable',
 'Vercel-CDN-Cache-Control':'public, max-age=31536000',
 'X-Content-Type-Options':'nosniff',
};

function scenarioFrom(value:string|null):CallScenario|null{
 return value&&Object.hasOwn(callScenarios,value)?value as CallScenario:null;
}
function errorResponse(error:string,status:number){return Response.json({error},{status,headers:{'Cache-Control':'no-store'}});}

export async function GET(req:Request){
 const origin=req.headers.get('origin');
 if(origin&&origin!==new URL(req.url).origin)return errorResponse('Request origin is not allowed.',403);
 const url=new URL(req.url),scenario=scenarioFrom(url.searchParams.get('scenario'));
 if(!scenario)return errorResponse('Choose a valid call scenario.',400);
 if(url.searchParams.get('v')!==voiceVersion)return errorResponse('This voice version is not available.',404);
 if(url.searchParams.get('status')==='1')return Response.json({available:!!process.env.OPENAI_API_KEY},{headers:{'Cache-Control':'no-store'}});
 const turnValue=url.searchParams.get('turn'),conversation=callScenarios[scenario].conversation;
 if(!turnValue||!/^\d+$/.test(turnValue))return errorResponse('Choose a valid call turn.',400);
 const line=conversation[Number(turnValue)];
 if(!line)return errorResponse('That call turn does not exist.',404);
 const token=process.env.OPENAI_API_KEY;
 if(!token)return errorResponse('Natural voice is not configured on this server.',503);
 try{return new Response(await generateCallAudio(token,line),{headers:audioHeaders});}
 catch{return errorResponse('Natural voice generation is temporarily unavailable.',503);}
}
