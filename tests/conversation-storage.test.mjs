import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(fs.readFileSync('drizzle/'+file,'utf8'));
const now=new Date().toISOString(),callId='11111111-1111-4111-8111-111111111111';
for(const id of ['a','b'])db.prepare('INSERT INTO stores(id,name,retailer,city,address,phone,owner_hash,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,'Store '+id,'Retailer','City','Address','','owner',now,now);
const add=(id,store,session)=>db.prepare('INSERT INTO web_conversations(id,store_id,session_hash,assistant_id,created_at,product_snapshot) VALUES(?,?,?,?,?,?)').run(id,store,session,'assistant-'+store,now,JSON.stringify([{id:'p',name:'Apple iPhone 17',category:'Phones',quantity:0}]));
add('one','a','hash-first');add('two','b','hash-second');add('duplicate','a','hash-first');
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new Statement(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)||null;}async all(){return {results:db.prepare(this.sql).all(...this.args)};}async run(){return {meta:{changes:Number(db.prepare(this.sql).run(...this.args).changes)}};}}
globalThis.__conversationDB={prepare:sql=>new Statement(sql)};
const compiled=await build({entryPoints:['app/api/conversations/route.ts'],bundle:true,platform:'node',format:'esm',write:false,plugins:[{name:'isolated-conversations',setup(b){
 b.onResolve({filter:/^(?:@\/lib\/server|\.\/server)$/},()=>({path:'server',namespace:'fixture'}));
 b.onResolve({filter:/^\.\/web-store-agent$/},()=>({path:'voice',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='voice'?"export const voiceKeys=()=>({privateKey:'test-secret'});":`export const database=()=>globalThis.__conversationDB;export const requestOrigin=req=>new URL(req.url).origin;export const cookie=(req,key)=>req.headers.get('cookie')?.match(new RegExp(key+'=([^;]+)'))?.[1]||'';export const hash=async x=>'hash-'+x;export const canManage=async(req,id)=>req.headers.get('x-owner')===id;`}));
}}]});
const route=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const original=globalThis.fetch;let remoteCount=0;
let provider={id:callId,type:'webCall',assistantId:'assistant-a',createdAt:now,startedAt:now,endedAt:new Date(Date.parse(now)+30000).toISOString(),status:'ended',endedReason:'customer-ended-call',artifact:{messages:[{role:'system',message:'DO NOT EXPOSE'},{role:'bot',message:'Hello!'},{role:'user',message:'iPhone 17 price?'}]}};
globalThis.fetch=async()=>{remoteCount++;return Response.json(provider);};
const origin='https://cartlyst.example';
const post=(session,body,extra={})=>route.POST(new Request(origin+'/api/conversations',{method:'POST',headers:{origin,cookie:'cl_web_voice='+session,...extra},body:JSON.stringify(body)}));
const get=(session,query='',extra={})=>route.GET(new Request(origin+'/api/conversations?'+query,{headers:{cookie:'cl_web_voice='+session,...extra}}));
try{
 assert.equal((await post('second',{action:'attach',id:'one',callId})).status,404);assert.equal(remoteCount,0);
 assert.equal((await post('first',{action:'attach',id:'one',callId},{origin:'https://bad.example'})).status,403);
 provider={...provider,assistantId:'assistant-b'};assert.equal((await post('first',{action:'attach',id:'one',callId})).status,503);assert.equal(db.prepare('SELECT vapi_call_id FROM web_conversations WHERE id=?').get('one').vapi_call_id,null);
 provider={...provider,assistantId:'assistant-a',type:'outboundPhoneCall'};assert.equal((await post('first',{action:'attach',id:'one',callId})).status,503);
 provider={...provider,type:'webCall',createdAt:'2020-01-01T00:00:00Z'};assert.equal((await post('first',{action:'attach',id:'one',callId})).status,503);
 provider={...provider,createdAt:now};assert.equal((await post('first',{action:'attach',id:'one',callId})).status,200);
 let response=await get('first');let data=await response.json();assert.equal(response.status,200);assert.equal(data.calls.length,2);const call=data.calls.find(c=>c.id==='one');assert.equal(call.messages.length,2);assert.equal(call.duration_seconds,30);assert.equal(call.messages[1].role,'customer');assert.ok(!JSON.stringify(data).includes('DO NOT EXPOSE'));assert.ok(!JSON.stringify(data).includes('session_hash'));assert.ok(!JSON.stringify(data).includes('assistant-a'));assert.ok(!JSON.stringify(data).includes('test-secret'));
 assert.equal((await get('second','scope=retailer&store=a')).status,403);
 data=await (await get('second','scope=retailer&store=a',{'x-owner':'a'})).json();assert.equal(data.calls.length,2);assert.equal(data.insights.completed,1);assert.equal(data.insights.products[0].inquiries,1);assert.equal(data.insights.products[0].outOfStockInquiries,1);
 data=await (await get('second')).json();assert.equal(data.calls.length,1);assert.equal(data.calls[0].store_id,'b');assert.equal(data.insights,undefined);
 assert.equal((await post('first',{action:'attach',id:'duplicate',callId})).status,503);
 assert.equal(db.prepare('SELECT status,messages FROM web_conversations WHERE id=?').get('duplicate').status,'prepared');
 assert.equal(db.prepare('SELECT messages FROM web_conversations WHERE id=?').get('duplicate').messages,'[]');
 // A provider call ID can only belong to one browser conversation.
 assert.equal(db.prepare('SELECT count(*) n FROM web_conversations WHERE vapi_call_id=?').get(callId).n,1);
 const empty=await route.GET(new Request(origin+'/api/conversations'));assert.deepEqual((await empty.json()).calls,[]);
 console.log('Conversation routes: real migrations, provider verification, one-call ownership, cross-customer/store isolation, privacy, demand totals, and empty history passed (offline).');
}finally{globalThis.fetch=original;db.close();delete globalThis.__conversationDB;}
