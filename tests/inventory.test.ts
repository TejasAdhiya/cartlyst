import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {detectHeader,normalizeRows,readSheets,suggestCategory,numeric,imageFields,productImportIssue} from '../lib/inventory.ts';
const rows=[['October stock'],[],['Description','Item Code','Closing Stock','Selling Price','Bank Offer'],['iPhone 17 Pro','APL-17P',12,'₹1,34,900','Sample bank offer'],['MacBook Air','MBA',4,'99,900','Student offer'],['Samsung Galaxy S24','S24',0,59999,''],['iPhone cover','COVER',20,899,''],['Unfamiliar device','MISC','','',''],['Grand Total','',36]];
const d=detectHeader(rows);assert.equal(d.row,2);const products=normalizeRows(rows,d.row,d.mapping);
assert.equal(products.length,5);assert.deepEqual(products.map(p=>p.category),['Phones','Laptops','Phones','Accessories','Other']);
assert.equal(products[0].price,134900);assert.equal(products[2].quantity,0);assert.equal(products[4].quantity,null);assert.equal(products[4].review,true);assert.equal(products[0].offer,'Sample bank offer');
assert.ok(Number.isNaN(numeric('-2')));assert.ok(normalizeRows([rows[2],['Broken quantity','TEST','many',100,'']],0,d.mapping)[0].issue);
assert.equal(suggestCategory('Samsung Galaxy Tab S10'),'Tablets');assert.equal(suggestCategory('Sony Bravia 55-inch'),'TVs & Displays');
const categoryCases:[string,string,string][]=[
 ['Apple iPhone 16 Pro','Phones','model family'],['Samsung Galaxy S26 Ultra 5G','Phones','Samsung model family'],['Samsung A56 5G','Phones','Samsung series shorthand'],['Redmi Note 14 Pro','Phones','Xiaomi model family'],['OnePlus 13','Phones','OnePlus model family'],['Google Pixel 10 Pro','Phones','Pixel model family'],
 ['Dell Inspiron 14 laptop','Laptops','retailer product description'],['Apple MacBook Air M4','Laptops','Apple model family'],['ASUS ROG Strix G16','Laptops','gaming laptop family'],['ASUS ROG Zephyrus G16','Laptops','Zephyrus laptop family'],['Lenovo LOQ 15','Laptops','Lenovo gaming laptop family'],['Lenovo Chromebook Plus','Laptops','Chromebook'],
 ['Apple Mac mini M4','Desktop Computers','desktop computer'],['Dell OptiPlex Micro','Desktop Computers','desktop model family'],
 ['Apple iPad Air 11-inch','Tablets','iPad family'],['Microsoft Surface Pro 11','Tablets','Surface tablet family'],['Amazon Kindle Paperwhite','Tablets','e-reader'],
 ['LG 55-inch OLED evo 4K TV','TVs & Displays','OLED television'],['Samsung 32-inch monitor','TVs & Displays','monitor'],['Sony BRAVIA 4K Google TV','TVs & Displays','retailer series name'],
 ['Apple AirPods Pro 3','Audio','Apple earbuds'],['JBL Flip 7 Bluetooth Speaker','Audio','speaker model family'],['Sony WH-1000XM6','Audio','headphone model family'],['Sony WH-1000XM6 Wireless Headphones','Audio','plural retail product type'],
 ['Canon EOS R50 mirrorless camera','Cameras & Imaging','camera'],['GoPro HERO13 action camera','Cameras & Imaging','action camera'],
 ['PlayStation 5 Slim Console','Gaming','game console'],['Nintendo Switch OLED','Gaming','game console'],['Steam Deck OLED','Gaming','portable game console'],
 ['Apple Watch Series 11','Wearables','watch'],['Samsung Galaxy Watch Ultra','Wearables','watch family'],['Samsung Galaxy Watch 8','Wearables','Samsung watch family'],
 ['TP-Link Deco mesh Wi-Fi system','Networking','mesh networking'],['Netgear Nighthawk WiFi router','Networking','router'],
 ['Epson EcoTank L3250 all-in-one printer','Printers & Scanners','printer'],['Brother document scanner','Printers & Scanners','scanner'],
 ['NVIDIA GeForce RTX 5070 graphics card','Computer Components','graphics card'],['1 TB NVMe SSD','Computer Components','storage component'],['SanDisk Extreme Portable SSD','Computer Components','portable storage component'],
 ['LG 420 L frost-free refrigerator','Appliances','home appliance'],['IFB front-load washing machine','Appliances','home appliance'],['Philips air fryer 4.2 L','Appliances','kitchen appliance'],['Daikin 1.5 Ton 5 Star Inverter AC','Appliances','air conditioner abbreviation'],
 ['iPhone 16 back cover','Accessories','phone accessory'],['Wireless mouse','Accessories','computer accessory'],['Logitech MX Master 3S','Accessories','mouse model family'],['Apple MagSafe Charger','Accessories','phone charger'],['Belkin 65W GaN Charger','Accessories','charger product type'],
];
for(const [name,expected,reason] of categoryCases)assert.equal(suggestCategory(name),expected,reason+': '+name);
assert.equal(suggestCategory('Unfamiliar product with a long model code','Mobile phones'),'Phones');
assert.equal(suggestCategory('Unfamiliar product','Appliances'),'Appliances');
assert.equal(suggestCategory('Unfamiliar product','Electronics'),'Other','generic hints must not force a guess');
assert.equal(suggestCategory('Unfamiliar product','Computers'),'Other','ambiguous computer hints must not imply a laptop');
assert.equal(suggestCategory('Unfamiliar product'),'Other','unknown products stay reviewable');
console.log('Passed product taxonomy: common brand/model families, accessory priority, category hints and safe unknown fallback.');
const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'Products');
const buffer=XLSX.write(wb,{type:'array',bookType:'xlsx'});assert.equal(readSheets(buffer)[0].name,'Products');
const csv=new TextEncoder().encode('Product Name,Qty,Price,Offer\nJBL Flip,7,"9,999",Sale\n');const csvSheets=readSheets(csv.buffer);const cd=detectHeader(csvSheets[0].rows);assert.equal(normalizeRows(csvSheets[0].rows,cd.row,cd.mapping)[0].category,'Audio');
console.log('Passed: messy headers, categories, totals, quantities, prices, offers, XLSX and CSV.');

const catalogRows=[['Product','SKU','EAN','MPN','Icecat ID'],['Dell G5 5587','STORE-1','5397184119709','5587-9709','56195846']];
const catalog=detectHeader(catalogRows);const identified=normalizeRows(catalogRows,catalog.row,catalog.mapping)[0];assert.equal(identified.gtin,'5397184119709');assert.equal(identified.mpn,'5587-9709');assert.equal(identified.icecat_id,'56195846');assert.equal(identified.sku,'STORE-1');
console.log('Passed separate store SKU, barcode, MPN and Icecat ID imports.');

const supplierRows=[
 ['Supplier inventory'],
 ['Product name','SKU / code','Stock quantity','Price (₹)','Offer / discount','Category hint'],
 ['Unfamiliar device','001-SUP',7,'₹1,299.50','  10% off  ','Audio'],
 ['Another device','002-SUP',0,0,'Free delivery','Accessories'],
 ['Unknown device','003-SUP','','','','Other'],
];
const supplierBook=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(supplierBook,XLSX.utils.aoa_to_sheet(supplierRows),'Supplier stock');
const supplierSheet=readSheets(XLSX.write(supplierBook,{type:'array',bookType:'xlsx'}))[0];
const supplierHeader=detectHeader(supplierSheet.rows);
assert.equal(supplierHeader.row,1);
assert.deepEqual(['name','sku','quantity','price','offer','category'].map(field=>supplierHeader.mapping[field as keyof typeof supplierHeader.mapping]),[0,1,2,3,4,5]);
const supplied=normalizeRows(supplierSheet.rows,supplierHeader.row,supplierHeader.mapping);
assert.deepEqual(supplied.map(p=>[p.name,p.sku,p.quantity,p.price,p.offer,p.category]),[
 ['Unfamiliar device','001-SUP',7,1299.5,'10% off','Audio'],
 ['Another device','002-SUP',0,0,'Free delivery','Accessories'],
 ['Unknown device','003-SUP',null,null,'','Other'],
]);
assert.equal(supplied[0].issue,'');
assert.equal(supplied[2].review,true);
assert.ok(imageFields.every(field=>supplierHeader.mapping[field]===-1&&supplied.every(p=>p[field]==='')));
console.log('Passed exact six supplier workbook headers, SKU, stock, rupee prices, offers and category hints.');

for(const headers of [
 ['Image URL','Image URL 2','Image URL 3'],
 ['Photo URL','Photo URL 2','Photo URL 3'],
 ['Product image URL','Product image URL 2','Product image URL 3'],
 ['Product photo URL','Product photo URL 2','Product photo URL 3'],
 ['image_url','image_url_2','image_url_3'],
 ['Image URL 1','Image 2 URL','Photo 3 URL'],
]){
 const photoRows=[['Product name',...headers],['Sample device','  https://cdn.example.com/front.jpg?size=1200&token=abc  ','\thttps://cdn.example.com/side.png\n',' https://supplier.example.com/back.webp '],['Blank photos',' ','',null],['No photo cells']];
 const photoHeader=detectHeader(photoRows);
 assert.deepEqual(imageFields.map(field=>photoHeader.mapping[field]),[1,2,3],headers.join(', '));
 const imported=normalizeRows(photoRows,photoHeader.row,photoHeader.mapping);
 assert.deepEqual(imageFields.map(field=>imported[0][field]),['https://cdn.example.com/front.jpg?size=1200&token=abc','https://cdn.example.com/side.png','https://supplier.example.com/back.webp']);
 assert.equal(imported[0].issue,'');
 for(const blank of imported.slice(1)){
  assert.deepEqual(imageFields.map(field=>blank[field]),['','','']);
  assert.equal(blank.issue,'');
 }
}
console.log('Passed supplier image aliases, trimmed query strings, three photo slots, blank and absent photos.');

const unsafePhotoUrls=[
 'http://cdn.example.com/front.jpg','ftp://example.com/front.jpg','file:///etc/passwd','javascript:alert(1)','data:image/png;base64,AA==',
 '/images/front.jpg','not a URL','https://localhost/front.jpg','https://intranet/front.jpg','https://printer.local/front.jpg',
 'https://127.0.0.1/front.jpg','https://0.0.0.0/front.jpg','https://10.0.0.1/front.jpg','https://192.168.1.10/front.jpg',
 'https://169.254.169.254/latest/meta-data','https://172.16.0.1/front.jpg','https://172.31.255.255/front.jpg','https://[::1]/front.jpg',
 'https://user:password@example.com/front.jpg','https://example.com:8443/front.jpg','https://example.com/'+('x'.repeat(2048)),
];
const photoHeaders=['Product name','Image URL','Image URL 2','Image URL 3'];
for(const field of imageFields){
 for(const url of unsafePhotoUrls){
  const cells:unknown[]=['Sample device','','',''];cells[imageFields.indexOf(field)+1]='  '+url+'  ';
  const data=[photoHeaders,cells],header=detectHeader(data),product=normalizeRows(data,header.row,header.mapping)[0];
  assert.equal(product[field],url,'Keep invalid input available for correction');
  assert.match(product.issue||'',new RegExp('Image URL'+(field==='image_url'?'':' '+field.slice(-1))+' must be public HTTPS'),url);
  assert.ok(productImportIssue({...product,offer:'An unrelated edit'}),'Unrelated edits must retain invalid photo issues');
  assert.equal(productImportIssue({...product,[field]:'https://cdn.example.com/fixed.jpg'}),'');
  assert.equal(productImportIssue({...product,[field]:''}),'');
 }
}
const multipleInvalid=normalizeRows([photoHeaders,['Device','javascript:bad','https://192.168.0.1/photo.jpg','https://cdn.example.com/valid.jpg']],0,detectHeader([photoHeaders]).mapping)[0];
assert.match(multipleInvalid.issue||'',/Image URL, Image URL 2 must be public HTTPS/);
assert.match(productImportIssue({...multipleInvalid,quantity:1.5}),/whole, non-negative stock/);
assert.match(productImportIssue({...multipleInvalid,price:-1}),/valid price/);
assert.match(productImportIssue({...multipleInvalid,quantity:NaN}),/whole, non-negative stock/);
console.log('Passed unsafe supplier-link rejection in all three slots, editable corrections, and quantity/price validation precedence (offline).');
