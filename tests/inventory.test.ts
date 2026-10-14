import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {detectHeader,normalizeRows,readSheets,suggestCategory,numeric} from '../lib/inventory.ts';
const rows=[['October stock'],[],['Description','Item Code','Closing Stock','Selling Price','Bank Offer'],['iPhone 17 Pro','APL-17P',12,'₹1,34,900','Sample bank offer'],['MacBook Air','MBA',4,'99,900','Student offer'],['Samsung Galaxy S24','S24',0,59999,''],['iPhone cover','COVER',20,899,''],['Unfamiliar device','MISC','','',''],['Grand Total','',36]];
const d=detectHeader(rows);assert.equal(d.row,2);const products=normalizeRows(rows,d.row,d.mapping);
assert.equal(products.length,5);assert.deepEqual(products.map(p=>p.category),['Phones','Laptops','Phones','Accessories','Other']);
assert.equal(products[0].price,134900);assert.equal(products[2].quantity,0);assert.equal(products[4].quantity,null);assert.equal(products[4].review,true);assert.equal(products[0].offer,'Sample bank offer');
assert.ok(Number.isNaN(numeric('-2')));assert.ok(normalizeRows([rows[2],['Broken quantity','TEST','many',100,'']],0,d.mapping)[0].issue);
assert.equal(suggestCategory('Samsung Galaxy Tab S10'),'Tablets');assert.equal(suggestCategory('Sony Bravia 55-inch'),'TVs & Displays');
const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Products');
const buffer=XLSX.write(wb,{type:'array',bookType:'xlsx'});assert.equal(readSheets(buffer)[0].name,'Products');
const csv=new TextEncoder().encode('Product Name,Qty,Price,Offer\nJBL Flip,7,"9,999",Sale\n');const csvSheets=readSheets(csv.buffer);const cd=detectHeader(csvSheets[0].rows);assert.equal(normalizeRows(csvSheets[0].rows,cd.row,cd.mapping)[0].category,'Audio');
console.log('Passed: messy headers, categories, totals, quantities, prices, offers, XLSX and CSV.');

const catalogRows=[['Product','SKU','EAN','MPN','Icecat ID'],['Dell G5 5587','STORE-1','5397184119709','5587-9709','56195846']];
const catalog=detectHeader(catalogRows);const identified=normalizeRows(catalogRows,catalog.row,catalog.mapping)[0];assert.equal(identified.gtin,'5397184119709');assert.equal(identified.mpn,'5587-9709');assert.equal(identified.icecat_id,'56195846');assert.equal(identified.sku,'STORE-1');
console.log('Passed separate store SKU, barcode, MPN and Icecat ID imports.');
