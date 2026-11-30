'use client';
import {useEffect,useRef,useState} from 'react';
import {Mic} from 'lucide-react';
import type {SavedProduct} from './product-catalog';

type Recognition = {
 lang:string; start():void; abort():void; stop():void;
 onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
 onerror:(()=>void)|null; onend:(()=>void)|null;
};
const numbers:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,zero:0,ek:1,do:2,teen:3,chaar:4,paanch:5,'एक':1,'दो':2,'तीन':3,'चार':4,'पाँच':5,'पांच':5,'छह':6,'सात':7,'आठ':8,'नौ':9,'दस':10,'शून्य':0};
type Operation='sold'|'received'|'set';
function parseCommand(text:string){
 const value=text.toLowerCase().replace(/[०-९]/g,ch=>String('०१२३४५६७८९'.indexOf(ch)));
 const operations:Operation[]=[];
 if(/\b(sold|sell|remove)\b|बेच|बिक/.test(value))operations.push('sold');
 if(/\b(received|add|restock|aaye)\b|आए|जोड़/.test(value))operations.push('received');
 if(/\b(set)\b|कर दो/.test(value))operations.push('set');
 const token='(\\d+|'+Object.keys(numbers).join('|')+')';
 const hits=[...new Set([...value.matchAll(new RegExp('(?:^|\\s)'+token+'\\s*(?:pieces?|units?|items?|पीस|यूनिट)(?=\\s|[.,!?]|$)','gu'))].map(m=>m[1]))];
 const simple=value.match(new RegExp('^(?:sold|add|received|set(?: stock to)?)\\s+'+token+'$','u'));
 const amount=hits.length===1?hits[0]:hits.length===0?simple?.[1]:undefined;
 return {operation:operations.length===1?operations[0]:undefined,amount:amount===undefined?'':String(numbers[amount]??Number(amount))};
}
export default function VoiceStock({products,onSaved}:{products:SavedProduct[];onSaved:(product:SavedProduct)=>void}){
 const [text,setText]=useState(''),[productId,setProduct]=useState(''),[operation,setOperation]=useState<Operation|''>(''),[amount,setAmount]=useState(''),[language,setLanguage]=useState('en-IN'),[listening,setListening]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const recognition=useRef<Recognition|null>(null);
 const proposal=useRef<{id:string;signature:string}|null>(null);
 const [reviewed,setReviewed]=useState('');
 useEffect(()=>()=>{recognition.current?.abort();},[]);
 const product=products.find(item=>item.id===productId);
 const units=Number(amount);
 const next=product&&operation&&amount&&Number.isSafeInteger(units)&&units>=0&&(operation==='set'||units>0)
  ?operation==='set'?units:product.quantity===null?null:product.quantity+(operation==='sold'?-units:units)
  :null;
 const signature=JSON.stringify([productId,product?.version,operation,amount,text]);
 const valid=next!==null&&next>=0&&next<=100000000&&next!==product?.quantity;
 function interpret(value:string){
  const parsed=parseCommand(value);
  setOperation(parsed.operation||'');setAmount(parsed.amount);setReviewed('');
  const normalized=value.toLowerCase();
  const matches=products.filter(item=>[item.sku,item.name].some(alias=>alias&&(' '+normalized.replace(/[.,!?]/g,' ')+' ').includes(' '+alias.toLowerCase()+' ')));
  setProduct(matches.length===1?matches[0].id:'');
  setMessage(matches.length===1?'Review the proposed change.':'Choose the exact product and verify the change.');
 }
 function record(){
  if(listening){recognition.current?.stop();return;}
  const browser=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
  const Speech=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Speech){setMessage('Speech recognition is unavailable in this browser. Type the command or use the stock fields.');return;}
  const session=new Speech();recognition.current=session;session.lang=language;
  session.onresult=event=>{const value=event.results[0][0].transcript;setText(value);interpret(value);};
  session.onerror=()=>setMessage('Could not recognize speech. Check microphone access or type the update.');
  session.onend=()=>setListening(false);
  try{setListening(true);setMessage('Listening…');session.start();}
  catch{setListening(false);setMessage('Could not start the microphone.');}
 }
 async function save(){
  if(!product||!valid||reviewed!==signature||!operation)return;
  setBusy(true);
  if(proposal.current?.signature!==signature)proposal.current={signature,id:crypto.randomUUID()};
  try{
   const action=operation==='set'?{quantity:units}:{delta:operation==='sold'?-units:units};
   const response=await fetch('/api/products/'+product.id+'/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...action,version:product.version,actionId:proposal.current.id})});
   const data=await response.json() as {product?:SavedProduct;error?:string};
   if(!response.ok||!data.product)throw Error(data.error||'Could not update stock.');
   setMessage(product.name+' now has '+data.product.quantity+' units.');
   onSaved(data.product);setReviewed('');setAmount('');setText('');
  }catch(error){setMessage((error as Error).message);}
  finally{setBusy(false);}
 }
 return <section className="stock-voice-panel" aria-label="Speak a stock update">
  <h3>Speak a stock update</h3>
  {!products.length?<p>Upload inventory first to make stock updates.</p>:<>
   <p className="stock-voice-meta">Try “Sold two units of iPhone 17 Pro.” Review the product and quantity before saving.</p>
   <div className="stock-voice-actions">
    <label>Speech language<select value={language} onChange={event=>setLanguage(event.target.value)} disabled={listening||busy}><option value="en-IN">English (India)</option><option value="hi-IN">Hindi</option></select></label>
    <button type="button" className="primary-btn" onClick={record} disabled={busy}><Mic size={17}/>{listening?'Stop listening':'Speak update'}</button>
   </div>
   <label>Command<input maxLength={400} value={text} onChange={event=>setText(event.target.value)} disabled={busy}/></label>
   <button className="secondary-btn" type="button" disabled={!text.trim()||busy||listening} onClick={()=>interpret(text)}>Read command</button>
   <label>Product<select value={productId} onChange={event=>setProduct(event.target.value)} disabled={busy}><option value="">Select the exact variant</option>{products.map(item=><option key={item.id} value={item.id}>{item.name}{item.sku?' · '+item.sku:''}</option>)}</select></label>
   <label>Change<select value={operation} onChange={event=>setOperation(event.target.value as Operation|'')} disabled={busy}><option value="">Choose the change</option><option value="sold">Sold units</option><option value="received">Received units</option><option value="set">Set total stock</option></select></label>
   <label>Units<input type="number" min="0" max="100000000" step="1" value={amount} onChange={event=>setAmount(event.target.value)} disabled={busy}/></label>
   {product&&<p>{product.name}{product.sku?' · '+product.sku:''} · {product.quantity??'Unknown'} → {valid?next:'—'}</p>}
   <button type="button" className="primary-btn" disabled={!valid||busy||listening} onClick={()=>reviewed===signature?void save():setReviewed(signature)}>{busy?'Saving…':reviewed===signature?'Confirm stock change':'Review stock change'}</button>
   {reviewed===signature&&valid&&<p>Confirm the change from {product?.quantity??'unknown'} to {next} units.</p>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
