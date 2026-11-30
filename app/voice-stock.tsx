'use client';

import {useEffect,useRef,useState} from 'react';
import {Check,Mic,Square} from 'lucide-react';
import {parseStockCommand,stockReply,stockVariant,type StockCommand} from '@/lib/stock-command';
import type {SavedProduct} from './product-catalog';

type Recognition = {
 lang:string; start():void; abort():void;
 onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
 onerror:((event:{error:string})=>void)|null; onend:(()=>void)|null;
};
export type StockUpdate = {id:string;name:string;before:number|null;after:number;at:string};
type Proposal = {product:SavedProduct; next:number; id:string};

export default function VoiceStock({products,onSaved,onConflict}:{products:SavedProduct[];onSaved:(product:SavedProduct,event:StockUpdate)=>void;onConflict:()=>void}){
 const [language,setLanguage]=useState('en-IN');
 const [listening,setListening]=useState(false),[busy,setBusy]=useState(false);
 const [transcript,setTranscript]=useState(''),[message,setMessage]=useState('');
 const [draft,setDraft]=useState<Proposal|null>(null);
 const command=useRef<StockCommand>({});
 const proposal=useRef<Proposal|null>(null);
 const session=useRef<Recognition|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const inFlight=useRef(false),utterance=useRef<SpeechSynthesisUtterance|null>(null);
 const current=useRef({products,onSaved,onConflict});

 useEffect(()=>{current.current={products,onSaved,onConflict};},[products,onSaved,onConflict]);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);if(utterance.current){utterance.current.onend=null;utterance.current.onerror=null;window.speechSynthesis?.cancel();}if(session.current){session.current.onend=null;session.current.abort();}},[]);

 function cancel(){
  if(timer.current)clearTimeout(timer.current);
  if(utterance.current){utterance.current.onend=null;utterance.current.onerror=null;utterance.current=null;window.speechSynthesis?.cancel();}
  if(session.current){session.current.onend=null;session.current.abort();session.current=null;}
  command.current={};proposal.current=null;setDraft(null);setListening(false);setTranscript('');setMessage('');
 }

 async function save(){
  const change=proposal.current;
  if(!change||inFlight.current)return;
  inFlight.current=true;setBusy(true);
  try{
   const response=await fetch('/api/products/'+change.product.id+'/stock',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({quantity:change.next,version:change.product.version,actionId:change.id}),
   });
   const data=await response.json() as {product?:SavedProduct;event?:StockUpdate;error?:string};
   if(response.status===409){cancel();current.current.onConflict();}
   if(!response.ok||!data.product||!data.event)throw Error(data.error||'Could not save stock. Say confirm to retry.');
   cancel();current.current.onSaved(data.product,data.event);
  }catch(error){setMessage((error as Error).message);}
  finally{setBusy(false);inFlight.current=false;}
 }

 function listen(lang=language){
  if(session.current||inFlight.current)return;
  const browser=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
  const Speech=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Speech){setMessage('Voice updates need a browser with speech recognition, such as Chrome.');return;}
  const speech=new Speech();
  session.current=speech;speech.lang=lang;
  let prompt='';
  function respond(value:string){prompt=value;setMessage(value);}

  speech.onresult=event=>{
   const value=event.results[0]?.[0]?.transcript?.trim();
   if(!value)return;
   const answer=stockReply(value);
   if(answer==='cancel'){cancel();setMessage('Update cancelled.');return;}
   if(proposal.current){
    if(answer==='confirm'){void save();return;}
    respond('Say confirm to save, or cancel to start over.');return;
   }
   setTranscript(value);
   const parsed=parseStockCommand(value,current.current.products,command.current);
   command.current=parsed;
   const product=current.current.products.find(item=>item.id===parsed.productId);
   const {operation,amount}=parsed;
   if(!product){
    const choices=current.current.products.filter(item=>parsed.candidateIds?.includes(item.id)).slice(0,4);
    if(choices.length){respond('Which variant? '+choices.map(item=>stockVariant(item)||item.sku||item.name).join(', or ')+'.');}
    else respond('Say the exact product name or SKU, including the variant.');
    return;
   }
   if(!operation){respond('Did you sell stock, receive stock, or want to set the total?');return;}
   if(amount===undefined||!Number.isSafeInteger(amount)||amount<0||(operation!=='set'&&amount===0)){respond('Say how many units.');return;}
   if(operation!=='set'&&product.quantity===null){command.current={productId:product.id};respond('Current stock is unknown. Say “set stock to” and the total on hand.');return;}
   const next=operation==='set'?amount:product.quantity!+(operation==='sold'?-amount:amount);
   if(next<0||next>100000000){command.current={productId:product.id};respond('Say a change that leaves stock between zero and 100 million units.');return;}
   if(next===product.quantity){command.current={productId:product.id};respond('That is already the current stock. Say a different quantity.');return;}
   const change={product,next,id:crypto.randomUUID()};
   proposal.current=change;setDraft(change);respond(
    `${product.name}. Stock will change from ${product.quantity??'unknown'} to ${next}. Say confirm to save, or cancel.`
   );
  };
  speech.onerror=event=>{
   prompt='';
   if(event.error!=='aborted')setMessage(event.error==='not-allowed'?'Allow microphone access and try again.':proposal.current?'Tap the mic to say “confirm” or “cancel”.':'I didn’t catch that. Tap the mic to try again.');
  };
  speech.onend=()=>{
   if(session.current!==speech)return;
   session.current=null;
   if(!prompt){setListening(false);return;}
   const resume=()=>{if(timer.current)clearTimeout(timer.current);utterance.current=null;timer.current=setTimeout(()=>listen(lang),220);};
   if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){resume();return;}
   const spoken=new SpeechSynthesisUtterance(prompt);
   spoken.lang=lang;
   utterance.current=spoken;
   spoken.onend=resume;spoken.onerror=resume;
   timer.current=setTimeout(()=>{
    spoken.onend=null;spoken.onerror=null;window.speechSynthesis.cancel();resume();
   },9500);
   window.speechSynthesis.speak(spoken);
  };
  try{setListening(true);speech.start();}
  catch{session.current=null;setListening(false);setMessage('Could not start the microphone. Try again.');}
 }

 if(!products.length)return null;
 return <section className="stock-voice-panel" aria-label="Speak a stock update">
  <div className="stock-voice-heading"><div><h3>Update stock by voice</h3><p className="stock-voice-meta">Try “Sold two units of iPhone 17 Pro.”</p></div>
   <label>Language<select value={language} onChange={event=>setLanguage(event.target.value)} disabled={listening||busy||!!draft}><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option></select></label>
  </div>
  <div className="stock-voice-actions">
   <button type="button" className="primary-btn" onClick={()=>{setMessage('Listening…');listen();}} disabled={listening||busy}><Mic size={17}/>{busy?'Saving…':listening?'Listening…':draft?'Speak confirmation':'Speak update'}</button>
   {(listening||draft)&&<button type="button" className="secondary-btn" onClick={cancel} disabled={busy}><Square size={14}/>Cancel</button>}
   {transcript&&!draft&&<p className="stock-transcript">“{transcript}”</p>}
  </div>
  {draft&&<div className="voice-confirmation"><strong>{draft.product.name}{stockVariant(draft.product)?' · '+stockVariant(draft.product):''}</strong><span>{draft.product.quantity??'Unknown'} → {draft.next} units</span><button type="button" className="secondary-btn" onClick={()=>void save()} disabled={busy}><Check size={16}/>Confirm</button></div>}
  {message&&<p className="stock-voice-feedback" role="status">{message}</p>}
 </section>;
}
