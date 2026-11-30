'use client';
import {Phone,PhoneIncoming,History} from 'lucide-react';
import Link from './transition-link';
import {useBrowserCall} from './browser-call-provider';
export default function StoreVoiceButton({storeId,storeName,enabled}:{storeId:string;storeName:string;enabled:boolean}){const calls=useBrowserCall();return <div className="store-web-voice">{enabled&&<><button disabled={calls.busy} onClick={()=>calls.openCall({id:storeId,name:storeName})}><Phone size={14}/>Call agent</button><button disabled={calls.busy} onClick={()=>void calls.requestIncoming({id:storeId,name:storeName})} aria-label={'Request an incoming in-app call from '+storeName}><PhoneIncoming size={14}/><span>Ring me in app</span></button></>}<Link className="store-conversation-link" href={'/customer/history?store='+encodeURIComponent(storeId)} aria-label={'Conversation history with '+storeName}><History size={14}/></Link></div>;}
