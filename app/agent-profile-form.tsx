'use client';
import {useState} from 'react';
import {avatars,type AgentAvatarKind} from '@/lib/agent-profile';
import AgentAvatar from './agent-avatar';

export default function AgentProfileForm({storeId,name,kind}:{storeId:string;name:string;kind:AgentAvatarKind}){
 const [displayName,setName]=useState(name);
 const [avatar,setAvatar]=useState(kind);
 const [status,setStatus]=useState('');
 const [busy,setBusy]=useState(false);
 return <form className="agent-profile-form" onSubmit={async event=>{
  event.preventDefault();
  setBusy(true);
  try{
   const response=await fetch('/api/store-agent',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({storeId,displayName,avatar})});
   const result=await response.json() as {error?:string};
   if(!response.ok)throw Error(result.error);
   setStatus('Agent profile saved.');
  }catch(error){setStatus((error as Error).message);}
  finally{setBusy(false);}
 }}>
  <label>Agent name<input placeholder="Store assistant" maxLength={40} value={displayName} onChange={e=>setName(e.target.value)}/></label>
  <div className="agent-profile-options" role="group" aria-label="Agent avatar">
   {avatars.map(option=><button key={option} type="button" aria-label={option+' avatar'} aria-pressed={avatar===option} onClick={()=>setAvatar(option)}><AgentAvatar kind={option}/></button>)}
  </div>
  <button className="secondary-btn" disabled={busy}>Save agent profile</button>
  {status&&<p role="status">{status}</p>}
 </form>;
}
