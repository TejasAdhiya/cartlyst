'use client';

import {useEffect,useRef,useState} from 'react';
import {Mic,Square} from 'lucide-react';
import type Vapi from '@vapi-ai/web';
import {parseStockCommand,stockReply,stockVariant,type StockCommand} from '@/lib/stock-command';
import {voiceErrorMessage} from '@/lib/browser-call';
import {vapiConstructor} from '@/lib/vapi-client';
import type {stockVoiceAssistant} from '@/lib/stock-voice';
import type {SavedProduct} from './product-catalog';

export type StockUpdate = {id:string;name:string;before:number|null;after:number;at:string};
type Proposal = {product:SavedProduct;next:number;id:string};
type Session = {controller:AbortController;sdk?:Vapi;closing?:boolean;operationPrompts:number;timer?:ReturnType<typeof setTimeout>};
type Phase = 'idle'|'connecting'|'live';

function stopSession(session:Session){
 session.controller.abort();
 clearTimeout(session.timer);
 session.sdk?.removeAllListeners();
 void session.sdk?.stop();
}

export default function VoiceStock({storeId,products,onSaved,onConflict}:{
 storeId:string;products:SavedProduct[];
 onSaved:(product:SavedProduct,event:StockUpdate)=>void;onConflict:()=>void;
}){
 const [language,setLanguage]=useState('en-IN'),[phase,setPhase]=useState<Phase>('idle');
 const [configured,setConfigured]=useState<boolean|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[transcript,setTranscript]=useState('');
 const [draft,setDraft]=useState<Proposal|null>(null);
 const session=useRef<Session|null>(null),command=useRef<StockCommand>({}),proposal=useRef<Proposal|null>(null);
 const inFlight=useRef(false),current=useRef({products,onSaved,onConflict});

 useEffect(()=>{current.current={products,onSaved,onConflict};},[products,onSaved,onConflict]);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch('/api/stock-voice?store='+encodeURIComponent(storeId),{signal:controller.signal})
   .then(async response=>{if(!response.ok)throw Error();const value=await response.json() as {configured?:boolean};setConfigured(value.configured===true);})
   .catch(()=>{if(!controller.signal.aborted)setMessage('Could not check Vapi availability.');});
  return()=>{controller.abort();if(session.current)stopSession(session.current);session.current=null;};
 },[storeId]);

 function clearProposal(){
  command.current={};proposal.current=null;setDraft(null);setTranscript('');
 }

 function stop(status:string){
  const active=session.current;
  session.current=null;
  if(active)stopSession(active);
  clearProposal();setPhase('idle');setMessage(status);
 }

 function say(active:Session,text:string,end=false){
  if(end)active.closing=true;
  setMessage(text);
  active.sdk?.say(text.replace(/\bGB\b/g,'gigabytes'),end,!end,true);
 }

 async function save(active:Session){
  const change=proposal.current;
  if(!change||inFlight.current)return;
  inFlight.current=true;setBusy(true);
  try{
   const response=await fetch('/api/products/'+change.product.id+'/stock',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({quantity:change.next,version:change.product.version,actionId:change.id}),
   });
   const result=await response.json() as {product?:SavedProduct;event?:StockUpdate;error?:string};
   if(response.status===409){
    clearProposal();current.current.onConflict();
    if(session.current===active)say(active,'Stock changed while we were talking. Say the full update again.');
    return;
   }
   if(!response.ok||!result.product||!result.event)throw Error(result.error||'Could not save stock.');
   clearProposal();current.current.onSaved(result.product,result.event);
   if(session.current===active)say(active,language==='hi-IN'?'स्टॉक अपडेट हो गया।':'Stock updated.',true);
  }catch{
   if(session.current===active)say(active,'Could not save stock. Say confirm to retry.');
  }finally{setBusy(false);inFlight.current=false;}
 }

 function interpret(active:Session,value:string){
  if(active.closing||inFlight.current)return;
  const answer=stockReply(value);
  if(answer==='cancel'){
   clearProposal();say(active,language==='hi-IN'?'स्टॉक अपडेट रद्द कर दिया।':'Update cancelled.',true);return;
  }
  if(proposal.current){
   if(answer==='confirm')void save(active);
   else say(active,'Say confirm to save, or cancel.');
   return;
  }
  setTranscript(value);
  const parsed=parseStockCommand(value,current.current.products,command.current,active.operationPrompts>=2);
  command.current=parsed;
  const product=current.current.products.find(item=>item.id===parsed.productId);
  const {amount,operation}=parsed;
  if(!product){
   active.operationPrompts=0;
   const variants=current.current.products.filter(item=>parsed.candidateIds?.includes(item.id)).slice(0,4);
   const choices=variants.map(item=>stockVariant(item)||item.sku||item.name);
   say(active,choices.length?'Which variant? '+choices.join(', or ')+'.':'Say the exact product name or SKU, including the variant.');
   return;
  }
  if(!operation){
   active.operationPrompts++;
   const hindi=language==='hi-IN';
   if(active.operationPrompts===1){
    say(active,hindi?'माल आया है, बिका है, या आप कुल स्टॉक बता रहे हैं?':'Did stock come in, go out, or are you giving the total on hand?');
   }else{
    const options=hindi?'माल आया तो एक कहें, बिका तो दो, और कुल स्टॉक के लिए तीन।':'Say one for a delivery, two for a sale, or three for the total.';
    if(active.operationPrompts===2 || /repeat|again|दोहरा/i.test(value))say(active,options);
    else setMessage(options);
   }
   return;
  }
  active.operationPrompts=0;
  if(amount===undefined||!Number.isSafeInteger(amount)||amount<0||(operation!=='set'&&amount===0)){say(active,'Say how many units.');return;}
  if(operation!=='set'&&product.quantity===null){
   command.current={productId:product.id};say(active,'Current stock is unknown. Say set stock to, then the total on hand.');return;
  }
  const next=operation==='set'?amount:product.quantity!+(operation==='sold'?-amount:amount);
  if(next<0||next>100000000||next===product.quantity){
   command.current={productId:product.id};say(active,'Say a different quantity within the current stock limits.');return;
  }
  const change={product,next,id:crypto.randomUUID()};
  proposal.current=change;setDraft(change);
  const variant=stockVariant(product);
  say(active,language==='hi-IN'
   ? `${product.name} ${variant} का स्टॉक ${product.quantity??'अज्ञात'} से ${next} होगा। सेव करने के लिए हाँ कहें, या रद्द करने के लिए नहीं।`
   : `${product.name} ${variant}. Stock will change from ${product.quantity??'unknown'} to ${next}. Say confirm to save, or cancel.`);
 }

 async function start(){
  if(session.current)return;
  const active:Session={controller:new AbortController(),operationPrompts:0};
  session.current=active;clearProposal();setPhase('connecting');setMessage('Connecting to Vapi…');
  active.timer=setTimeout(()=>{if(session.current===active)stop('Vapi took too long to connect. Try again.');},30000);
  try{
   const response=await fetch('/api/stock-voice',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:active.controller.signal,
    body:JSON.stringify({storeId,language}),
   });
   const result=await response.json() as {publicKey?:string;assistant?:ReturnType<typeof stockVoiceAssistant>;error?:string};
   if(!response.ok||!result.publicKey||!result.assistant)throw Error(result.error||'Could not prepare the Vapi call.');
   const Client=vapiConstructor(await import('@vapi-ai/web'));
   if(session.current!==active)return;
   const sdk=new Client(result.publicKey);
   active.sdk=sdk;
   sdk.on('call-start',()=>{if(session.current===active){clearTimeout(active.timer);setPhase('live');setMessage('Listening for a stock update…');}});
   sdk.on('call-end',()=>{if(session.current===active){session.current=null;clearTimeout(active.timer);sdk.removeAllListeners();clearProposal();setPhase('idle');setMessage(message=>message==='Stock updated.'||message==='स्टॉक अपडेट हो गया।'||message==='Update cancelled.'?message:'Voice session ended.');}});
   sdk.on('error',error=>{if(session.current===active)stop(voiceErrorMessage(error));});
   sdk.on('message',event=>{
    if(session.current!==active||active.closing||event.type!=='transcript'||event.role!=='user'||typeof event.transcript!=='string')return;
    const value=event.transcript.trim();
    if(!value)return;
    setTranscript(value.slice(0,400));
    if(event.transcriptType==='final')interpret(active,value.slice(0,400));
   });
   // The SDK DTO models Vapi message subscriptions as scalars, while the API takes arrays.
   const call=await sdk.start(result.assistant as unknown as Parameters<Vapi['start']>[0]);
   if(session.current!==active)void sdk.stop();
   else if(!call)stop('Could not connect to Vapi. Try again.');
  }catch(error){if(session.current===active)stop(error instanceof Error?error.message:'Could not connect to Vapi.');}
 }

 if(!products.length)return null;
 return <section className="stock-voice-panel" aria-label="Speak a stock update">
  <div className="stock-voice-heading"><div><h3>Update stock by voice</h3><p className="stock-voice-meta">Try “Sold two units of iPhone 17 Pro.”</p></div>
   {configured&&<label>Language<select value={language} onChange={event=>setLanguage(event.target.value)} disabled={phase!=='idle'||busy}><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option></select></label>}
  </div>
  {configured===false?<p role="status">Vapi keys are not set. Voice stock updates are unavailable.</p>:
   <div className="stock-voice-actions">
    {phase==='idle'?<button type="button" className="primary-btn" onClick={()=>void start()} disabled={busy}><Mic size={17}/>Speak update</button>:
     <button type="button" className="secondary-btn" onClick={()=>stop('Voice session ended.')} disabled={busy}><Square size={14}/>End voice session</button>}
    {transcript&&<p className="stock-transcript">Heard “{transcript}”</p>}
   </div>}
  {draft&&<div className="voice-confirmation"><strong>{draft.product.name}{stockVariant(draft.product)?' · '+stockVariant(draft.product):''}</strong><span>{draft.product.quantity??'Unknown'} → {draft.next} units</span></div>}
  {message&&<p className="stock-voice-feedback" role="status">{message}</p>}
 </section>;
}
