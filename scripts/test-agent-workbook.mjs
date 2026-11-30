// Explicit local-only fixture import. Never modifies another store or deploys anything.
import fs from 'node:fs';
import {readSheets,detectHeader,normalizeRows} from '../lib/inventory.ts';
const [filename,storeId]=process.argv.slice(2);
if(!filename||!storeId)throw new Error('Usage: node --experimental-strip-types scripts/test-agent-workbook.mjs <workbook> <store-id>');
const bytes=fs.readFileSync(filename);const sheets=readSheets(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const products=sheets.flatMap(sheet=>{const d=detectHeader(sheet.rows);return normalizeRows(sheet.rows,d.row,d.mapping);});
if(products.some(p=>p.issue))throw new Error('Workbook validation failed. Review the source before import.');
if(products.some(p=>!p.agent_knowledge||Object.keys(p.agent_knowledge).length!==8))throw new Error('Not all eight knowledge fields were retained.');
const form=new FormData();form.set('store',storeId);form.set('file',new File([bytes],filename.split(/[\\/]/).pop()));form.set('products',JSON.stringify(products));
const r=await fetch('http://127.0.0.1:5173/api/inventory',{method:'POST',body:form});
const result=await r.json();if(!r.ok)throw new Error(result.error);
console.log(JSON.stringify({imported:result.count,knowledgeFieldsPerProduct:8,categories:[...new Set(products.map(p=>p.category))],zeroStock:products.filter(p=>p.quantity===0).length}));
