import type {CallLine} from './call-scenarios';

const maxAudioBytes=5*1024*1024;
const voices={agent:'marin',customer:'cedar'} as const;

export async function generateCallAudio(token:string,line:CallLine):Promise<ArrayBuffer>{
 const instructions=line.who==='agent'
  ?'Speak as a warm, capable Indian retail store assistant on a phone call. Use natural Indian English, relaxed conversational pacing, clear pronunciation, and a friendly, confident tone. Sound spontaneous and human, never like a navigation system or an advertisement. Do not add words or sound effects.'
  :'Speak as a real customer calling an electronics store in India. Use natural Indian English, an easy conversational pace, and a curious but polite tone. Sound spontaneous, never like a scripted voice-over. Do not add words or sound effects.';
 const response=await fetch('https://api.openai.com/v1/audio/speech',{
  method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
  body:JSON.stringify({model:'gpt-4o-mini-tts',voice:voices[line.who],input:line.text,instructions,response_format:'mp3'}),
  signal:AbortSignal.timeout(25000),
 });
 if(!response.ok)throw new Error('Speech generation failed.');
 const audio=await response.arrayBuffer();
 if(!audio.byteLength||audio.byteLength>maxAudioBytes)throw new Error('The generated voice clip could not be used.');
 return audio;
}
