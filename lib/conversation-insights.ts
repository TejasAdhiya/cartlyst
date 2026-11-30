export type Turn={role:'customer'|'assistant';text:string};
export type InquiryProduct={id:string;name:string;category:string;quantity:number|null};
export type Conversation={id:string;store_id:string;store_name?:string;status:string;created_at:string;started_at:string|null;ended_at:string|null;duration_seconds:number;messages:Turn[];end_reason:string;product_snapshot:InquiryProduct[];mentioned_products?:string[]};
const normalize=(s:string)=>s.toLowerCase().replace(/([a-z])(\d)/g,'$1 $2').replace(/(\d)([a-z])/g,'$1 $2').replace(/[^a-z0-9]+/g,' ').trim();
const variant=/^(?:pro|max|plus|ultra|mini|fe|lite|air)\b/;
export function mentionedProducts(turns:Turn[],products:InquiryProduct[]){
 const unique=[...new Map(products.map(p=>[p.name+'|'+p.category,p])).values()];
 const found=new Map<string,InquiryProduct>();
 for(const turn of turns.filter(t=>t.role==='customer')){
  const text=' '+normalize(turn.text)+' ';
  const matches=unique.flatMap(p=>{const full=normalize(p.name);const short=full.replace(/^(apple|samsung|sony|lg|dell|hp|asus|lenovo|oneplus|google|bose|jbl|whirlpool|daikin|tcl) /,'');
   // Require the complete model name. Never turn a broad family into a variant.
   const alias=(short.split(' ').length>=2?short:full).replace(/^galaxy /,'').replace(/ (4|5) g$/,'');const at=text.indexOf(' '+alias+' ');
   if(at<0)return [];const tail=text.slice(at+alias.length+2).trim();if(variant.test(tail)||/^\d+\b(?! (gb|tb)\b)/.test(tail))return [];
   return [{p,alias,at}];
  });
  for(const m of matches)if(!matches.some(other=>other!==m&&other.at===m.at&&other.alias.length>m.alias.length))found.set(m.p.name+'|'+m.p.category,m.p);
 }
 return [...found.values()];
}
export function parseProviderCall(call:Record<string,unknown>){
 const artifact=call.artifact as {messages?:unknown[]}|undefined;
 const raw=Array.isArray(artifact?.messages)?artifact.messages:Array.isArray(call.messages)?call.messages:[];
 const messages:Turn[]=raw.flatMap((value:unknown)=>{if(!value||typeof value!=='object')return [];const m=value as {role?:string;message?:unknown;content?:unknown};const text=typeof m.message==='string'?m.message:typeof m.content==='string'?m.content:'';const role=m.role==='user'?'customer':['bot','assistant'].includes(m.role||'')?'assistant':null;return role&&text.trim()?[{role,text:text.trim().slice(0,12000)} as Turn]:[];}).slice(0,1000);
 const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
 const started=date(call.startedAt),ended=date(call.endedAt);
 return {messages,started,ended,duration:started&&ended?Math.max(0,Math.round((Date.parse(ended)-Date.parse(started))/1000)):0,status:ended||call.status==='ended'?'ended':call.status==='in-progress'?'connected':'connecting',reason:typeof call.endedReason==='string'?call.endedReason.slice(0,200):''};
}
const intentRules:[string,RegExp][]=[['Offers & price',/\b(prices?|costs?|offers?|discounts?|emi|cashback|rupees?|banks?|cards?|deals?|kitne|kitna)\b/i],['Stock & availability',/\b(stocks?|available|availability|left|quantity|units?|milega|hai kya)\b/i],['Features & comparison',/\b(features?|specs?|specifications?|cameras?|batter(y|ies)|ram|storage|compare|comparison|better|differences?)\b/i],['Policies & service',/\b(warrant(y|ies)|returns?|refunds?|exchange|delivery|installation|repairs?|polic(y|ies))\b/i],['Purchase & visit',/\b(buy|purchase|reserve|book|visit|address|directions?|open|timings?)\b/i]];
export function conversationInsights(calls:Conversation[],days=30,now=new Date()){
 const start=new Date(now);start.setUTCHours(0,0,0,0);start.setUTCDate(start.getUTCDate()-days+1);
 const completed=calls.filter(c=>c.status==='ended'&&c.started_at&&Date.parse(c.created_at)>=start.getTime());
 const analyzed=completed.filter(c=>c.messages.some(t=>t.role==='customer'));
 const products=new Map<string,{name:string;category:string;inquiries:number;outOfStockInquiries:number}>();const intents=new Map<string,number>();const daily=new Map<string,number>();
 for(let i=0;i<days;i++){const d=new Date(start);d.setUTCDate(d.getUTCDate()+i);daily.set(d.toISOString().slice(0,10),0);}
 let unmatched=0;const heat=Array.from({length:7},()=>Array(24).fill(0) as number[]);
 for(const call of completed){const day=call.created_at.slice(0,10);if(daily.has(day))daily.set(day,daily.get(day)!+1);const local=new Date(Date.parse(call.started_at||call.created_at)+330*60000);heat[(local.getUTCDay()+6)%7][local.getUTCHours()]++;}
 for(const call of analyzed){const matches=mentionedProducts(call.messages,call.product_snapshot);if(!matches.length)unmatched++;for(const p of matches){const key=p.name+'|'+p.category;const item=products.get(key)||{name:p.name,category:p.category,inquiries:0,outOfStockInquiries:0};item.inquiries++;const variants=call.product_snapshot.filter(x=>x.name===p.name);if(variants.length&&variants.every(x=>x.quantity===0))item.outOfStockInquiries++;products.set(key,item);}const customer=call.messages.filter(t=>t.role==='customer').map(t=>t.text).join(' ');const found=intentRules.filter(([,rule])=>rule.test(customer));for(const [label] of found.length?found:[['General inquiry',/./] as [string,RegExp]])intents.set(label,(intents.get(label)||0)+1);}
 const ranked=[...products.values()].sort((a,b)=>b.inquiries-a.inquiries||a.name.localeCompare(b.name));const categories=new Map<string,number>();for(const p of ranked)categories.set(p.category,(categories.get(p.category)||0)+p.inquiries);
 return {completed:completed.length,analyzed:analyzed.length,pending:completed.length-analyzed.length,unmatched,totalSeconds:completed.reduce((n,c)=>n+c.duration_seconds,0),products:ranked,intents:[...intents].map(([name,count])=>({name,count})),categories:[...categories].map(([name,count])=>({name,count})),daily:[...daily].map(([date,count])=>({date,count})),heat};
}
