'use client';

import {useEffect, useRef, useState} from 'react';
import {AudioLines, Mic, MicOff, Pause, Phone, PhoneOff, Play, Volume2, VolumeX} from 'lucide-react';

type Line = {who: string; text: string};
type CallState = 'idle' | 'active' | 'paused' | 'ended' | 'complete';
type PendingTurn = {index: number; lines: Line[]} | null;

export default function CallSimulator({conversation, scenarioName}:{conversation:Line[];scenarioName:string}){
 const [callState,setCallState]=useState<CallState>('idle');
 const [currentLine,setCurrentLine]=useState<Line|null>(null);
 const [elapsed,setElapsed]=useState(0);
 const [speakerOn,setSpeakerOn]=useState(true);
 const [callerMuted,setCallerMuted]=useState(false);
 const [voiceNotice,setVoiceNotice]=useState('Browser voice preview · no live phone line');
 const voiceAvailable=typeof window!=='undefined'&&'speechSynthesis' in window&&typeof SpeechSynthesisUtterance!=='undefined';
 const activeRef=useRef(false),pausedRef=useRef(false),speakerRef=useRef(true),mutedRef=useRef(false);
 const timerRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const pendingRef=useRef<PendingTurn>(null);
 const utteranceRef=useRef<SpeechSynthesisUtterance|null>(null);
 const currentIndexRef=useRef(-1);

 useEffect(()=>{
  return ()=>{activeRef.current=false;if(timerRef.current)clearTimeout(timerRef.current);if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();};
 },[]);
 useEffect(()=>{if(callState!=='active')return;const timer=setInterval(()=>setElapsed(v=>v+1),1000);return()=>clearInterval(timer);},[callState]);

 function scheduleNext(index:number,lines:Line[],delay=450){
  if(timerRef.current)clearTimeout(timerRef.current);
  pendingRef.current={index,lines};
  timerRef.current=setTimeout(()=>{
   timerRef.current=null;
   if(!activeRef.current||pausedRef.current)return;
   pendingRef.current=null;
   runTurn(index,lines);
  },delay);
 }

 function runTurn(index:number,lines:Line[]){
  if(!activeRef.current||pausedRef.current)return;
  if(index>=lines.length){
   activeRef.current=false;setCallState('complete');setCurrentLine({who:'agent',text:'That’s the end of this example call.'});
   setVoiceNotice('Preview complete · no live call was placed');return;
  }
  currentIndexRef.current=index;
  const line=lines[index];setCurrentLine(line);
  const canSpeak=voiceAvailable&&speakerRef.current&&!(line.who==='customer'&&mutedRef.current);
  if(!canSpeak){scheduleNext(index+1,lines,2100);return;}
  try{
   const utterance=new SpeechSynthesisUtterance(line.text);utterance.lang='en-IN';utterance.rate=.94;utterance.pitch=line.who==='agent'?1.02:.94;utterance.volume=1;
   const voices=window.speechSynthesis.getVoices();
   utterance.voice=voices.find(v=>/^en-in$/i.test(v.lang))||voices.find(v=>/^en-(gb|us)/i.test(v.lang))||null;
   utterance.onstart=()=>setVoiceNotice('Speaking with your browser’s voice');
   utterance.onend=()=>{utteranceRef.current=null;scheduleNext(index+1,lines,520);};
   utterance.onerror=()=>{utteranceRef.current=null;setVoiceNotice('Voice playback stopped · transcript preview continues');scheduleNext(index+1,lines,700);};
   utteranceRef.current=utterance;window.speechSynthesis.speak(utterance);
  }catch{setVoiceNotice('Voice playback unavailable · transcript preview continues');scheduleNext(index+1,lines,1800);}
 }
 function startCall(){
  if(typeof window==='undefined')return;
  if('speechSynthesis' in window)window.speechSynthesis.cancel();
  if(timerRef.current)clearTimeout(timerRef.current);
  pendingRef.current=null;currentIndexRef.current=-1;activeRef.current=true;pausedRef.current=false;
  setElapsed(0);setCurrentLine(null);setCallState('active');
  setVoiceNotice(voiceAvailable?'Connecting the example call…':'Voice playback is unavailable in this browser');
  runTurn(0,conversation);
 }
 function endCall(){
  activeRef.current=false;pausedRef.current=false;pendingRef.current=null;
  if(timerRef.current)clearTimeout(timerRef.current);timerRef.current=null;
  if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();
  utteranceRef.current=null;setCallState('ended');setVoiceNotice('Call ended · no live phone line was used');
 }
 function pauseCall(){
  pausedRef.current=true;if(timerRef.current){clearTimeout(timerRef.current);timerRef.current=null;}
  if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.pause();
  setCallState('paused');setVoiceNotice('Call preview paused');
 }
 function resumeCall(){
  pausedRef.current=false;if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.resume();
  setCallState('active');setVoiceNotice('Call preview resumed');
  const pending=pendingRef.current;if(pending)scheduleNext(pending.index,pending.lines,350);
 }
 function toggleSpeaker(){
  const next=!speakerRef.current;speakerRef.current=next;setSpeakerOn(next);
  if(!next&&activeRef.current&&!pausedRef.current){
   if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();
   utteranceRef.current=null;scheduleNext(currentIndexRef.current+1,conversation,250);
  }
  setVoiceNotice(next?'Voice on · browser speech will play':'Voice off · transcript preview continues');
 }
 function toggleCallerMute(){const next=!mutedRef.current;mutedRef.current=next;setCallerMuted(next);}
 const time=`${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;
 const active=callState==='active'||callState==='paused';
 const label=callState==='active'?'CALL IN PROGRESS':callState==='paused'?'CALL PAUSED':callState==='complete'?'CALL COMPLETE':callState==='ended'?'CALL ENDED':'READY TO CALL';

 return <div className="cl-call-preview">
  <div className="cl-call-header"><div><span className="cl-call-icon"><Phone size={19}/></span><div><strong>Cartlyst store assistant</strong><small>{scenarioName} · example store</small></div></div><span className={'cl-call-status '+(active?'is-active':'')}><i/>{label}</span></div>
  <div className="cl-phone-stage">
   <div className="cl-phone-earpiece" aria-hidden="true"/>
   <div className={'cl-caller-avatar '+(active?'is-ringing':'')}><span className="cl-avatar-logo"><i/><i/><i/><i/></span><span className="cl-avatar-audio"><AudioLines size={17}/></span></div>
   <p className="cl-caller-kicker">CARTLYST · RETAIL VOICE</p>
   <h3>{callState==='idle'?'Your store call':callState==='complete'||callState==='ended'?'Call finished':'Cartlyst Assistant'}</h3>
   <p className="cl-call-subtitle">{callState==='idle'?'A voice preview for this example scenario':active?'Helping a customer with '+scenarioName.toLowerCase():'This is an illustrative call preview'}</p>
   <div className="cl-call-clock" aria-label={'Call duration '+time}>{time}</div>
   <div className={'cl-call-wave '+(active?'is-active':'')} aria-hidden="true">{Array.from({length:31},(_,i)=><i key={i} style={{'--wave-height':`${8+Math.sin(i*.81)**2*31}px`,'--wave-delay':`${i*.04}s`} as React.CSSProperties}/>)}</div>
   <div className="cl-live-transcript" aria-live="polite" aria-atomic="true">
    {currentLine?<><small>{currentLine.who==='agent'?'CARTLYST ASSISTANT':'CUSTOMER'} · {active?'SPEAKING':'PREVIEW'}</small><p key={currentLine.text}>{currentLine.text}</p></>:<><small>VOICE PREVIEW</small><p>Tap below to hear a store conversation.</p></>}
   </div>
   {callState==='idle'||callState==='ended'||callState==='complete'?<button className="cl-start-call" onClick={startCall}><Phone size={17}/>{callState==='idle'?'Start voice call': 'Call again'}</button>:<div className="cl-phone-controls">
    <button className={'cl-call-control '+(callerMuted?'is-selected':'')} onClick={toggleCallerMute} aria-pressed={callerMuted} aria-label={callerMuted?'Unmute caller voice':'Mute caller voice'}>{callerMuted?<MicOff size={19}/>:<Mic size={19}/>}<span>{callerMuted?'Muted':'Mute'}</span></button>
    <button className="cl-call-control cl-call-control-end" onClick={endCall} aria-label="End call"><PhoneOff size={19}/><span>End</span></button>
    <button className={'cl-call-control '+(!speakerOn?'is-selected':'')} onClick={toggleSpeaker} aria-pressed={!speakerOn} aria-label={speakerOn?'Turn voice off':'Turn voice on'}>{speakerOn?<Volume2 size={19}/>:<VolumeX size={19}/>}<span>{speakerOn?'Speaker':'Sound off'}</span></button>
    <button className="cl-call-pause" onClick={callState==='paused'?resumeCall:pauseCall} aria-label={callState==='paused'?'Resume call':'Pause call'}>{callState==='paused'?<Play size={14} fill="currentColor"/>:<Pause size={14} fill="currentColor"/>}{callState==='paused'?'Resume':'Pause'}</button>
   </div>}
   <p className="cl-voice-note">{voiceNotice}</p>
  </div>
 </div>;
}
