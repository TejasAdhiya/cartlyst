'use client';

import {useEffect, useRef, useState} from 'react';
import {AudioLines, LoaderCircle, Mic, MicOff, Pause, Phone, PhoneOff, Play, Volume2, VolumeX} from 'lucide-react';
import {callScenarios as scenarioLines, type CallLine, type CallScenario} from '@/lib/call-scenarios';

type CallState = 'idle' | 'preparing' | 'ready' | 'active' | 'paused' | 'ended' | 'complete' | 'error';
type VoiceStatus = 'checking' | 'available' | 'unavailable';

export default function CallSimulator({scenario,scenarioName}:{scenario:CallScenario;scenarioName:string}){
 const [callState,setCallState]=useState<CallState>('idle');
 const [voiceStatus,setVoiceStatus]=useState<VoiceStatus>('checking');
 const [currentLine,setCurrentLine]=useState<CallLine|{who:'agent';text:string}|null>(null);
 const [elapsed,setElapsed]=useState(0);
 const [speakerOn,setSpeakerOn]=useState(true);
 const [callerMuted,setCallerMuted]=useState(false);
 const [voiceNotice,setVoiceNotice]=useState('Checking natural voice availability…');
 const activeRef=useRef(false),pausedRef=useRef(false),speakerRef=useRef(true),mutedRef=useRef(false);
 const timerRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const pendingTurnRef=useRef<number|null>(null);
 const audioRef=useRef<HTMLAudioElement|null>(null);
 const urlsRef=useRef<string[]>([]);
 const abortRef=useRef<AbortController|null>(null);
 const turnRef=useRef(-1);
 const preparedRef=useRef(false);

 useEffect(()=>{
  const controller=new AbortController();
  fetch(`/api/call-voice?v=1&status=1&scenario=${scenario}`,{signal:controller.signal,cache:'no-store'})
   .then(async response=>{if(!response.ok)throw new Error();return response.json() as Promise<{available:boolean}>;})
   .then(result=>{
    if(controller.signal.aborted)return;
    setVoiceStatus(result.available?'available':'unavailable');
    setVoiceNotice(result.available?'AI-generated natural voice · no live phone line':'Add OPENAI_API_KEY to server secrets to enable natural voice.');
   })
   .catch(()=>{if(!controller.signal.aborted){setVoiceStatus('unavailable');setVoiceNotice('Natural voice service is unavailable. Try refreshing in a moment.');}});
  return ()=>{
   controller.abort();activeRef.current=false;
   if(timerRef.current)clearTimeout(timerRef.current);
   abortRef.current?.abort();audioRef.current?.pause();
   urlsRef.current.forEach(url=>URL.revokeObjectURL(url));
  };
 },[scenario]);

 useEffect(()=>{if(callState!=='active')return;const timer=setInterval(()=>setElapsed(value=>value+1),1000);return()=>clearInterval(timer);},[callState]);

 function clearTimer(){if(timerRef.current){clearTimeout(timerRef.current);timerRef.current=null;}}
 function releaseAudio(){if(audioRef.current){audioRef.current.onended=null;audioRef.current.onerror=null;audioRef.current.pause();audioRef.current.currentTime=0;audioRef.current=null;}}
 function playbackError(){activeRef.current=false;pausedRef.current=false;clearTimer();releaseAudio();setCallState('error');setVoiceNotice('Voice playback stopped. Your prepared audio is ready to try again.');}

 async function prepareVoice(){
  if(voiceStatus!=='available')return;
  abortRef.current?.abort();const controller=new AbortController();abortRef.current=controller;
  setCallState('preparing');setVoiceNotice('Preparing natural voice for this sample call…');
  try{
   const results=await Promise.all(Array.from({length:scenarioLines[scenario].conversation.length},async(_,turn)=>{
    const response=await fetch(`/api/call-voice?v=1&scenario=${scenario}&turn=${turn}`,{signal:controller.signal,cache:'force-cache'});
    if(!response.ok)throw new Error('voice');
    return response.blob();
   }));
   if(controller.signal.aborted)return;
   urlsRef.current.forEach(url=>URL.revokeObjectURL(url));
   urlsRef.current=results.map(blob=>URL.createObjectURL(blob));
   preparedRef.current=true;setCallState('ready');setVoiceNotice('Voice is ready · AI-generated sample · no live phone line.');
  }catch{
   if(controller.signal.aborted)return;
   setCallState('error');setVoiceNotice('Natural voice could not be prepared. Check the server key and try again.');
  }finally{if(abortRef.current===controller)abortRef.current=null;}
 }

 function scheduleNext(index:number,delay=430){
  clearTimer();pendingTurnRef.current=index;
  timerRef.current=setTimeout(()=>{
   timerRef.current=null;pendingTurnRef.current=null;
   if(!activeRef.current||pausedRef.current)return;
   playTurn(index);
  },delay);
 }
 function playTurn(index:number){
  if(!activeRef.current||pausedRef.current)return;
  if(index>=scenarioLines[scenario].conversation.length){
   activeRef.current=false;releaseAudio();setCallState('complete');setCurrentLine({who:'agent',text:'That’s the end of this example call.'});setVoiceNotice('AI-generated voice preview complete · no live call was placed');return;
  }
  const line=scenarioLines[scenario].conversation[index] as CallLine;turnRef.current=index;setCurrentLine(line);
  if((line.who==='customer'&&mutedRef.current)||!speakerRef.current){scheduleNext(index+1,650);return;}
  const src=urlsRef.current[index];if(!src){playbackError();return;}
  const audio=new Audio(src);audio.preload='auto';audio.muted=!speakerRef.current;audioRef.current=audio;
  audio.onended=()=>{if(audioRef.current===audio)audioRef.current=null;scheduleNext(index+1,480);};
  audio.onerror=()=>{if(audioRef.current===audio)playbackError();};
  audio.play().catch(()=>{if(audioRef.current===audio)playbackError();});
 }
 function startCall(){
  if(!preparedRef.current)return;
  clearTimer();releaseAudio();pendingTurnRef.current=null;turnRef.current=-1;
  activeRef.current=true;pausedRef.current=false;setElapsed(0);setCurrentLine(null);setCallState('active');
  setVoiceNotice('AI-generated natural voice · no live phone line');playTurn(0);
 }
 function endCall(){
  activeRef.current=false;pausedRef.current=false;pendingTurnRef.current=null;clearTimer();releaseAudio();
  setCallState('ended');setVoiceNotice('Call ended · no live phone line was used');
 }
 function pauseCall(){
  pausedRef.current=true;clearTimer();audioRef.current?.pause();setCallState('paused');setVoiceNotice('Call preview paused');
 }
 function resumeCall(){
  pausedRef.current=false;setCallState('active');setVoiceNotice('AI-generated voice · call preview resumed');
  if(audioRef.current){audioRef.current.play().catch(playbackError);return;}
  if(pendingTurnRef.current!==null){scheduleNext(pendingTurnRef.current,250);return;}
  scheduleNext(turnRef.current+1,250);
 }
 function toggleSpeaker(){
  const next=!speakerRef.current;speakerRef.current=next;setSpeakerOn(next);
  if(audioRef.current)audioRef.current.muted=!next;
  setVoiceNotice(next?'Speaker on · AI-generated natural voice':'Speaker off · transcript preview continues');
 }
 function toggleCallerMute(){
  const next=!mutedRef.current;mutedRef.current=next;setCallerMuted(next);
  if(next&&currentLine?.who==='customer'&&activeRef.current){clearTimer();releaseAudio();scheduleNext(turnRef.current+1,250);}
 }

 const time=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
 const active=callState==='active'||callState==='paused';
 const label=callState==='active'?'CALL IN PROGRESS':callState==='paused'?'CALL PAUSED':callState==='complete'?'CALL COMPLETE':callState==='ended'?'CALL ENDED':callState==='preparing'?'PREPARING VOICE':'READY TO CALL';
 const canStart=voiceStatus==='available'&&preparedRef.current;

 return <div className="cl-call-preview">
  <div className="cl-call-header"><div><span className="cl-call-icon"><Phone size={19}/></span><div><strong>Cartlyst store assistant</strong><small>{scenarioName} · example store</small></div></div><span className={'cl-call-status '+(active?'is-active':'')}><i/>{label}</span></div>
  <div className="cl-phone-stage">
   <div className="cl-phone-earpiece" aria-hidden="true"/>
   <div className={'cl-caller-avatar '+(active?'is-ringing':'')}><span className="cl-avatar-logo"><i/><i/><i/><i/></span><span className="cl-avatar-audio"><AudioLines size={17}/></span></div>
   <p className="cl-caller-kicker">CARTLYST · RETAIL VOICE</p>
   <h3>{callState==='idle'||callState==='preparing'||callState==='ready'?'Your store call':callState==='complete'||callState==='ended'?'Call finished':'Cartlyst Assistant'}</h3>
   <p className="cl-call-subtitle">{callState==='idle'?'A natural AI voice preview for this example scenario':active?'Helping a customer with '+scenarioName.toLowerCase():'This is an illustrative call preview'}</p>
   <div className="cl-call-clock" aria-label={'Call duration '+time}>{time}</div>
   <div className={'cl-call-wave '+(active?'is-active':'')} aria-hidden="true">{Array.from({length:31},(_,i)=><i key={i} style={{'--wave-height':`${8+Math.sin(i*.81)**2*31}px`,'--wave-delay':`${i*.04}s`} as React.CSSProperties}/>)}</div>
   <div className="cl-live-transcript" aria-live="polite" aria-atomic="true">
    {currentLine?<><small>{currentLine.who==='agent'?'CARTLYST ASSISTANT':'CUSTOMER'} · {active?'SPEAKING':'PREVIEW'}</small><p key={currentLine.text}>{currentLine.text}</p></>:<><small>AI VOICE PREVIEW</small><p>Prepare the natural voice, then start the call.</p></>}
   </div>
   {!active&&<button className="cl-start-call" disabled={voiceStatus==='checking'||voiceStatus==='unavailable'||callState==='preparing'} onClick={canStart?startCall:prepareVoice}>
    {callState==='preparing'?<><LoaderCircle size={16} className="cl-voice-spinner"/>Preparing voice…</>:voiceStatus==='checking'?'Checking voice…':voiceStatus==='unavailable'?'Natural voice unavailable':canStart?<><Phone size={17}/>{callState==='ended'||callState==='complete'||callState==='error'?'Call again':'Start voice call'}</>:<><AudioLines size={17}/>Prepare natural voice</>}
   </button>}
   {active&&<div className="cl-phone-controls">
    <button className={'cl-call-control '+(callerMuted?'is-selected':'')} onClick={toggleCallerMute} aria-pressed={callerMuted} aria-label={callerMuted?'Unmute caller voice':'Mute caller voice'}>{callerMuted?<MicOff size={19}/>:<Mic size={19}/>}<span>{callerMuted?'Muted':'Mute'}</span></button>
    <button className="cl-call-control cl-call-control-end" onClick={endCall} aria-label="End call"><PhoneOff size={19}/><span>End</span></button>
    <button className={'cl-call-control '+(!speakerOn?'is-selected':'')} onClick={toggleSpeaker} aria-pressed={!speakerOn} aria-label={speakerOn?'Turn voice off':'Turn voice on'}>{speakerOn?<Volume2 size={19}/>:<VolumeX size={19}/>}<span>{speakerOn?'Speaker':'Sound off'}</span></button>
    <button className="cl-call-pause" onClick={callState==='paused'?resumeCall:pauseCall} aria-label={callState==='paused'?'Resume call':'Pause call'}>{callState==='paused'?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}{callState==='paused'?'Resume':'Pause'}</button>
   </div>}
   <p className="cl-voice-note">{voiceNotice}</p>
  </div>
 </div>;
}
