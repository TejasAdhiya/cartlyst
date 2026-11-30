'use client';

import {useEffect,useRef,useState} from 'react';
import {AudioLines,PhoneIncoming,Pencil,X} from 'lucide-react';
import {useBrowserCall} from './browser-call-provider';
import AgentAvatar from './agent-avatar';
import AgentProfileForm from './agent-profile-form';
import {agentProfile,type AgentAvatarKind,type AgentProfile} from '@/lib/agent-profile';

type AgentState={agent:{display_name:string;avatar:AgentAvatarKind};configured:boolean;webReady:boolean};
type Visitor={id:string;last_seen:string};

export default function StoreAgentSettings({storeId,storeName,visible}:{storeId:string;storeName:string;visible:boolean}){
 const [data,setData]=useState<AgentState|null>(null),[profile,setProfile]=useState<AgentProfile|null>(null);
 const [visitors,setVisitors]=useState<Visitor[]>([]),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [editing,setEditing]=useState(false),[greeting,setGreeting]=useState(false),[arriving,setArriving]=useState(false);
 const greetingTimer=useRef<ReturnType<typeof setTimeout>|null>(null),dismissTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const calls=useBrowserCall();

 useEffect(()=>{
  let active=true;
  fetch('/api/store-agent?store='+storeId,{cache:'no-store'}).then(async response=>{
   const info=await response.json() as AgentState&{error?:string};
   if(!response.ok)throw Error(info.error);
   if(active){setData(info);setProfile(agentProfile(info.agent.display_name,info.agent.avatar));}
  }).catch(error=>{if(active)setError(error.message);});
  return()=>{active=false;if(greetingTimer.current)clearTimeout(greetingTimer.current);if(dismissTimer.current)clearTimeout(dismissTimer.current);};
 },[storeId]);

 useEffect(()=>{
  if(!visible||!data?.webReady||!data.configured)return;
  let active=true;
  async function check(){
   try{
    const response=await fetch('/api/web-call-invitations?store='+storeId,{cache:'no-store'});
    if(!response.ok)return;
    const online=await response.json() as {visitors?:Visitor[]};
    if(active)setVisitors(online.visitors||[]);
   }catch{if(active)setVisitors([]);}
  }
  void check();
  const timer=setInterval(check,10000);
  return()=>{active=false;clearInterval(timer);};
 },[storeId,visible,data?.webReady,data?.configured]);

 function saved(next:AgentProfile){
  setProfile(next);setEditing(false);setArriving(true);setGreeting(false);
  if(greetingTimer.current)clearTimeout(greetingTimer.current);
  if(dismissTimer.current)clearTimeout(dismissTimer.current);
  greetingTimer.current=setTimeout(()=>{setArriving(false);setGreeting(true);},1250);
  dismissTimer.current=setTimeout(()=>setGreeting(false),9500);
 }
 async function ring(presenceId:string){
  setError('');setNotice('');
  try{
   const response=await fetch('/api/web-call-invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'ring-customer',storeId,presenceId})});
   if(!response.ok){const result=await response.json() as {error?:string};throw Error(result.error);}
   setNotice('Call invitation sent.');
  }catch(error){setError((error as Error).message);}
 }

 return <>
  {visible&&<section className="agent-settings-v2">
   <div className="agent-settings-heading-v2"><div><h2>Store agent</h2><p>Answers questions using this store’s latest inventory.</p></div>
    {profile?.displayName&&!editing&&<button type="button" className="secondary-btn" onClick={()=>setEditing(true)}><Pencil size={15}/>Edit agent</button>}
   </div>
   {profile&&(!profile.displayName||editing)?<AgentProfileForm storeId={storeId} profile={profile} onSaved={saved} onCancel={profile.displayName?()=>setEditing(false):undefined}/>:profile&&<div className="agent-ready">
    <AgentAvatar kind={profile.avatar}/><div><strong>{profile.displayName}</strong><small>{storeName}</small></div>
    {data?.configured&&data.webReady&&<button type="button" className="secondary-btn" disabled={calls.busy} onClick={()=>calls.openCall({id:storeId,name:storeName,...profile})}><AudioLines size={16}/>Test call</button>}
   </div>}
   {visitors.length>0&&profile?.displayName&&<div className="web-visitors"><h3>Customers available to call</h3>{visitors.map(visitor=><div className="web-visitor-row" key={visitor.id}><span>Visitor {visitor.id.slice(-6).toUpperCase()}</span><button onClick={()=>void ring(visitor.id)}><PhoneIncoming size={13}/>Ring in app</button></div>)}</div>}
   {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </section>}
  {profile?.displayName&&<div className={`agent-dock ${arriving?'agent-dock-arriving':''}`}>
   {greeting&&<div className="agent-dock-message" role="status">
    <button type="button" aria-label="Dismiss greeting" onClick={()=>setGreeting(false)}><X size={15}/></button>
    <strong>Hi, I’m {profile.displayName}!</strong>
    <p>I’ll keep up with {storeName}’s inventory and take customer calls while you run the store.</p>
   </div>}
   <button type="button" aria-label={profile.displayName+' store agent'} aria-expanded={greeting} onClick={()=>setGreeting(!greeting)}><AgentAvatar kind={profile.avatar}/></button>
  </div>}
 </>;
}
