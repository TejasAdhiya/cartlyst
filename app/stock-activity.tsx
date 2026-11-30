'use client';

import {useEffect} from 'react';
import {Check,Clock3} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import type {StockUpdate} from './voice-stock';

const timestamp = (value: string) => new Intl.DateTimeFormat('en-IN',{
 dateStyle:'medium',timeStyle:'short',
}).format(new Date(value));

export function StockCelebration({update,onClose}:{update:StockUpdate|null;onClose:()=>void}){
 useEffect(()=>{if(!update)return;const timer=setTimeout(onClose,6500);return()=>clearTimeout(timer);},[update,onClose]);
 return <Dialog open={!!update} onOpenChange={open=>{if(!open)onClose();}}>
  {update&&<DialogContent className="stock-celebration" showCloseButton={false}>
   <div className="celebration-icon"><Check size={26}/></div>
   <DialogTitle>Stock updated</DialogTitle>
   <DialogDescription>{update.name}</DialogDescription>
   <div className="celebration-movement" aria-label={`Stock changed from ${update.before??'unknown'} to ${update.after}`}>
    <div><small>Previous stock</small><strong>{update.before??'Unknown'}</strong></div>
    <div className={'stock-curve '+(update.before!==null&&update.after<update.before?'curve-down':'')} aria-hidden="true"><span/></div>
    <div><small>New stock</small><strong>{update.after.toLocaleString('en-IN')}</strong></div>
   </div>
   <time dateTime={update.at}>{timestamp(update.at)}</time>
   <button type="button" className="primary-btn" onClick={onClose}>OK</button>
  </DialogContent>}
 </Dialog>;
}

export function StockHistory({updates}:{updates:StockUpdate[]}){
 return <section className="panel stock-history">
  <div className="panel-heading"><div><h2>Stock activity</h2><p>Latest 50 saved adjustments</p></div><Clock3 size={20}/></div>
  {!updates.length?<p className="empty-state">Stock updates will appear here.</p>:<ul>{updates.map(update=><li key={update.id}>
   <div><strong>{update.name}</strong><time dateTime={update.at}>{timestamp(update.at)}</time></div>
   <span>{update.before??'Unknown'} <span aria-hidden="true">→</span> {update.after} units</span>
  </li>)}</ul>}
 </section>;
}
