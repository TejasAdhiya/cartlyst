import assert from 'node:assert/strict';
import {buildAgentPrompt,assistantConfig,commonStorePrompt} from '../lib/store-agent.ts';
import {knowledgeLabels,knowledgeFromRow,validateKnowledge} from '../lib/agent-knowledge.ts';
import {readSheets,detectHeader,normalizeRows} from '../lib/inventory.ts';
const store={id:'store-one',name:'First store',retailer:'Retailer',city:'City',address:'Address',phone:'1234567890'};
const knowledge={'Warranty information':'Not specified; confirm with staff.','Offer details / conditions':'Eligible bank not provided.'};
const products=[{name:'Phone Pro',sku:'BLACK-256',category:'Phones',price:134900,quantity:6,offer:'Eligible card discount',agent_knowledge:JSON.stringify(knowledge)},{name:'Phone Pro',sku:'SILVER-256',category:'Phones',price:134900,quantity:0,offer:'Eligible card discount',agent_knowledge:JSON.stringify(knowledge)}];
const timestamp='2026-10-24T12:00:00.000Z';
const prompt=buildAgentPrompt(store,products,timestamp);
const data=JSON.parse(prompt.slice(commonStorePrompt.length));
assert.equal(data.products.length,2);assert.equal(data.products[0].listedQuantity,6);assert.equal(data.products[1].listedQuantity,0);
assert.equal(data.products[0].sku,'BLACK-256');assert.equal(data.products[1].sku,'SILVER-256');
assert.equal(Object.keys(data.policyTexts).length,2);assert.equal(data.policyTexts[data.products[1].detailRefs['Warranty information']],knowledge['Warranty information']);
assert.equal(data.store.name,'First store');assert.equal(data.snapshotAt,timestamp);assert.equal(data.currency,'INR');
assert.throws(()=>buildAgentPrompt(store,[],timestamp),/Upload inventory/);
assert.equal(JSON.parse(buildAgentPrompt(store,[{...products[0],quantity:null,price:null}],timestamp).slice(commonStorePrompt.length)).products[0].listedQuantity,null);
assert.throws(()=>validateKnowledge({'unknown field':'text'}),/policy/);
assert.throws(()=>validateKnowledge({'Warranty information':'x'.repeat(4001)}),/4,000/);
assert.throws(()=>validateKnowledge([]),/object/);
assert.deepEqual(knowledgeFromRow([' Warranty Information ','Name'],['Verify coverage','Phone']),{'Warranty information':'Verify coverage'});
const config=assistantConfig(store,products,timestamp);
assert.equal(config.maxDurationSeconds,480);assert.equal(config.silenceTimeoutSeconds,30);assert.equal(config.artifactPlan.recordingEnabled,false);assert.equal(config.model.tools[0].type,'endCall');
assert.equal(config.model.maxTokens,220);
// Optional supplied workbook: check every retained product, not just one example.
if(process.argv[2]){
 const fs=await import('node:fs');const bytes=fs.readFileSync(process.argv[2]);
 const sheets=readSheets(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 const imported=sheets.flatMap(s=>{const d=detectHeader(s.rows);return normalizeRows(s.rows,d.row,d.mapping);});
 assert.equal(imported.length,35);assert.equal(imported.filter(p=>p.quantity===0).length,6);
 for(const product of imported){assert.equal(product.issue,'');assert.notEqual(product.category,'Other');assert.equal(Object.keys(validateKnowledge(product.agent_knowledge)).length,knowledgeLabels.length);}
 const actual=JSON.parse(buildAgentPrompt(store,imported.map(p=>({...p,agent_knowledge:JSON.stringify(p.agent_knowledge)})),timestamp).slice(commonStorePrompt.length));
 for(let i=0;i<imported.length;i++){const product=imported[i];const saved=actual.products[i];assert.equal(saved.sku,product.sku);assert.equal(saved.listedQuantity,product.quantity);assert.equal(saved.listedPrice,product.price);assert.equal(saved.offer,product.offer);for(const [label,text] of Object.entries(product.agent_knowledge!))assert.equal(actual.policyTexts[saved.detailRefs[label]],text);}
 console.log('All 35 workbook products, variants, offers, quantities and 280 policy fields retained.');
}
console.log('Store-agent data and configuration tests passed. Spoken intent behaviour requires live voice testing.');
