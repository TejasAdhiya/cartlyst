import {readFileSync} from 'node:fs';
import {detectHeader,normalizeRows,readSheets} from '../lib/inventory.ts';
import {hasDiscoverableModel} from '../lib/official-image-discovery.ts';
import {bundledProductPhotos,photoLookupContext} from '../lib/photo-policy.ts';

const path=process.argv[2];
if(!path)throw new Error('Usage: node --experimental-strip-types scripts/audit-inventory.ts <inventory.xlsx-or-csv>');
const bytes=readFileSync(path),sheets=readSheets(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const rows=sheets.flatMap(sheet=>{
 const header=detectHeader(sheet.rows);
 if(header.mapping.name<0)throw new Error('No product-name column found in '+sheet.name);
 return normalizeRows(sheet.rows,header.row,header.mapping).map(product=>{
  const context=photoLookupContext(product),images=bundledProductPhotos(context.name);
  return {sheet:sheet.name,name:product.name,sku:product.sku,quantity:product.quantity,price:product.price,offer:product.offer,category:product.category,
   requestedColor:context.color,photoStatus:images.length?'bundled-photo':hasDiscoverableModel(context.name)?'online-lookup-required':'identifier-or-supplier-photo-required',
   views:images.length,matchType:images[0]?.matchType||'',issue:product.issue||''};
 });
});
console.log(JSON.stringify({products:rows.length,units:rows.reduce((sum,p)=>sum+(p.quantity||0),0),
 invalidRows:rows.filter(p=>p.issue).length,missingSku:rows.filter(p=>!p.sku).length,
 immediatePhotos:rows.filter(p=>p.views).length,onlineLookupRequired:rows.filter(p=>p.photoStatus==='online-lookup-required').length,
 supplierOrIdentifierRequired:rows.filter(p=>p.photoStatus==='identifier-or-supplier-photo-required').length,rows},null,2));
