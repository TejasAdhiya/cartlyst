'use client';
import BrandMark from './brand-mark';
import {Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import {ArrowLeft} from 'lucide-react';
import Link from './transition-link';
import ConversationHub from './conversation-hub';
import WorkspaceMotion from './workspace-motion';
import './customer.css';
function History(){const params=useSearchParams();return <ConversationHub key={params.get('store')||'all'} storeId={params.get('store')||''}/>;}
export default function CustomerHistory(){return <main className="customer-page"><WorkspaceMotion/><header className="customer-header"><Link href="/" className="customer-brand" aria-label="Cartlyst home"><BrandMark/>cartlyst<span>.</span></Link><nav><Link href="/customer"><ArrowLeft size={14}/>Back to dashboard</Link></nav></header><div className="customer-history-shell"><Suspense fallback={<p>Loading conversations…</p>}><History/></Suspense></div></main>;}
