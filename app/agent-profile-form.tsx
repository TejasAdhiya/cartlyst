'use client';

import {useState} from 'react';
import {avatars,type AgentProfile} from '@/lib/agent-profile';
import AgentAvatar from './agent-avatar';

export default function AgentProfileForm({storeId,agentId,profile,onSaved,onCancel}:{
 storeId:string;agentId?:string;profile:AgentProfile;onSaved:(profile:AgentProfile & {id:string})=>void;onCancel?:()=>void;
}){
 const [displayName,setName]=useState(profile.displayName);
 const [avatar,setAvatar]=useState(profile.avatar);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <form className="agent-profile-form" onSubmit={async event=>{
  event.preventDefault();
  if(!displayName.trim()||busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/store-agent',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({storeId,agentId,displayName,avatar})});
   const result=await response.json() as AgentProfile&{id:string;error?:string};
   if(!response.ok)throw Error(result.error||'Could not save your agent.');
   onSaved(result);
  }catch(error){setError((error as Error).message);}
  finally{setBusy(false);}
 }}>
  <div className="agent-profile-preview"><AgentAvatar kind={avatar}/><strong>{displayName.trim()||'Your agent'}</strong></div>
  <div className="agent-profile-fields">
   <label>Agent name<input placeholder="e.g. Mira" required maxLength={40} value={displayName} onChange={event=>setName(event.target.value)}/></label>
   <div className="agent-profile-options" role="group" aria-label="Agent avatar">
    {avatars.map(option=><button key={option} type="button" aria-label={option+' avatar'} aria-pressed={avatar===option} onClick={()=>setAvatar(option)}><AgentAvatar kind={option}/></button>)}
   </div>
   <div className="agent-inline-actions"><button className="primary-btn" disabled={busy||!displayName.trim()}>{busy?'Saving…':profile.displayName?'Save changes':'Create agent'}</button>
    {onCancel&&<button type="button" className="secondary-btn" onClick={onCancel} disabled={busy}>Cancel</button>}
   </div>
   {error&&<p role="alert">{error}</p>}
  </div>
 </form>;
}
