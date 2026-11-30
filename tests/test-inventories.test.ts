import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testInventories,testInventoryPath} from '../lib/test-inventories.ts';
import {readSheets,detectHeader,normalizeRows} from '../lib/inventory.ts';
import {knowledgeLabels} from '../lib/agent-knowledge.ts';
import {buildAgentPrompt} from '../lib/store-agent.ts';
assert.equal(testInventories.length,10);assert.equal(testInventories.filter(v=>v.synthetic).length,10);assert.equal(testInventoryPath('../../.env'),null);
const fileHashes=new Set<string>();let total=0;let unknownPrice=false;let unknownStock=false;let zeroStock=false;
for(const item of testInventories){
 const bytes=fs.readFileSync('public'+testInventoryPath(item.id));assert.ok(bytes.length>1000);
 const worksheets=readSheets(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.equal(worksheets.length,1);
 const {row,mapping}=detectHeader(worksheets[0].rows);const products=normalizeRows(worksheets[0].rows,row,mapping);assert.equal(products.length,item.products,item.id);
 for(const product of products){assert.equal(product.issue,'',item.id+' '+product.name);assert.notEqual(product.category,'Other');assert.equal(Object.keys(product.agent_knowledge!).length,knowledgeLabels.length);if(item.synthetic){assert.match(product.agent_knowledge!['Agent guidance / important notes'],/SYNTHETIC TEST DATA/);assert.match(product.sku,/^T\d{2}-/);}unknownPrice ||= product.price===null;unknownStock ||= product.quantity===null;zeroStock ||= product.quantity===0;}
 const prompt=buildAgentPrompt({id:'test',name:'TEST ONLY',retailer:'TEST ONLY',city:'TEST ONLY',address:'TEST ONLY',phone:'Not for real calls'},products.map(product=>({...product,agent_knowledge:JSON.stringify(product.agent_knowledge)})),'2026-10-26T00:00:00.000Z');
 assert.ok(prompt.length<150000);fileHashes.add(JSON.stringify(products));total+=products.length;
}
assert.equal(fileHashes.size,10);assert.ok(unknownPrice);assert.ok(unknownStock);assert.ok(zeroStock);
console.log(`All 10 distinct XLSX files parsed through the real importer: ${total} products, full policy fields, valid categories and unknown/zero-stock cases. No store data saved.`);
