import assert from 'node:assert/strict';
import {resolveGallery,catalogTitleMatches,extractProductRecords,exactPhoneVariant,requestedColor,normalizeColor,productPhotoContext} from '../lib/catalog-matching.ts';
import {imageDetails,acceptableImage} from '../lib/image-quality.ts';
import {identifyProduct} from '../lib/product-identification.ts';
for(const name of ['Apple iPhone 16','iPhone 16 128GB Black','Apple iPhone 17','Apple iPhone 17 Pro 256GB Cosmic Orange','Samsung Galaxy S26 5G','Samsung Galaxy S26 Ultra 5G','Google Pixel 10','Sony WH-1000XM6 Wireless Headphones'])assert.ok(resolveGallery(name),name);
for(const name of ['iPhone 16 Pro','iPhone 16 Plus','iPhone 16e','iPhone 17 Pro Max','Samsung Galaxy S26 Plus','Galaxy S26 FE','Google Pixel 10 Pro','Sony WH-1000XM5','LG 55-inch OLED evo 4K TV','Dell Inspiron 14','Apple AirPods Pro','ASUS ROG Zephyrus G16'])assert.equal(resolveGallery(name),null,name);
assert.equal(resolveGallery('Apple iPhone 16 White')?.variant.color,'white');assert.equal(resolveGallery('Apple iPhone 16 Gold'),null);
assert.equal(catalogTitleMatches('Samsung Galaxy S26+ 256 GB Black','Samsung Galaxy S26'),false);assert.equal(catalogTitleMatches('Samsung Galaxy S26 Ultra 512 GB','Samsung Galaxy S26'),false);assert.equal(catalogTitleMatches('Google Pixel 10 Pro XL','Pixel 10'),false);assert.equal(catalogTitleMatches('Apple iPhone 16 Pro','iPhone 16'),false);assert.equal(catalogTitleMatches('DELL G5 5587 Intel Core i7','DELL G5 5587'),true);
assert.equal(identifyProduct('TCL 55-inch Google TV').brand,'TCL');assert.equal(identifyProduct('Belkin 65W Charger').brand,'Belkin');
const records=extractProductRecords('<script type="application/ld+json">{"@type":"ProductGroup","hasVariant":[{"@type":"Product","name":"iPhone 16","image":"valid"}],"review":[{"@type":"Product","name":"Wrong","image":"bad"}]}</script>');assert.equal(records.length,1);assert.equal(records[0].name,'iPhone 16');
assert.equal(imageDetails(new TextEncoder().encode('<html>not a real high-resolution product image</html>')),null);assert.equal(acceptableImage({width:80,height:80,type:'image/png'}),false);assert.equal(acceptableImage({width:1600,height:1200,type:'image/jpeg'}),true);assert.equal(acceptableImage({width:20000,height:20000,type:'image/png'}),false);
console.log('Passed exact models, colours, Plus/Pro/Ultra/FE rejection, broad-name abstention, explicit brands, review isolation and image quality bounds.');

assert.equal(catalogTitleMatches('LG OLED evo AI OLED55C46LA TV','LG OLED55C46LA'),true);

assert.ok(resolveGallery('Apple MacBook Air M4 13-inch'));assert.equal(resolveGallery('Apple MacBook Air M3 13-inch'),null);

// A retailer SKU can identify a color, never a substitute model or finish.
for(const sku of ['APL-IP17P-256-BLK','APL-IP17P-256-SLV'])assert.equal(resolveGallery('Apple iPhone 17 Pro 256GB',sku),null,sku+' must not select orange');
for(const sku of ['SAM-S26-256-BLK','SAM_S26_256_BLACK','SAM/S26/256/BLK','SAM.S26.256.BLK','SAM S26 256 blk']){
 const match=resolveGallery('Samsung Galaxy S26 5G',sku);
 assert.ok(match,sku);assert.equal(match.variant.color,'black',sku);assert.equal(match.colorSpecified,true);assert.equal(match.colorSource,'sku');assert.equal(match.requestedColor,'black');assert.equal(match.matchType,'exact-color');assert.equal(match.colorMatched,true);
}
assert.equal(resolveGallery('Samsung Galaxy S26 Ultra 512GB','SAM-S26U-512-BLK')?.variant.color,'black');
for(const color of ['GRY','GREY','GRAY','SLV','GRN'])assert.equal(resolveGallery('Samsung Galaxy S26','SAM-S26-256-'+color),null,'Unavailable '+color+' cannot select another finish');
assert.equal(resolveGallery('iPhone 17','APL-IP17-256-BLU'),null,'Blue is not a documented alias for mist blue');
assert.equal(resolveGallery('iPhone 16','APL-IP16-128-BLU'),null,'Blue is not a documented alias for ultramarine');

// Explicit title colors win over SKU hints, including conflicting SKU suffixes.
const prioritized=resolveGallery('Apple iPhone 16 White','APL-IP16-128-BLK');
assert.equal(prioritized?.variant.color,'white');assert.equal(prioritized?.colorSource,'name');assert.equal(prioritized?.requestedColor,'white');
assert.equal(resolveGallery('iPhone 16 White','APL-IP16-BLK-SLV')?.variant.color,'white');
assert.equal(resolveGallery('iPhone 17 Pro Cosmic Orange','APL-IP17P-256-BLK')?.variant.color,'cosmic orange');
assert.equal(resolveGallery('iPhone 17 Pro Black','APL-IP17P-256-ORG'),null,'An unsupported title color still takes priority');
for(const name of ['iPhone 16 Black White','iPhone 16 Black/White','iPhone 16 Black & White','iPhone 17 Mist Blue Black'])assert.equal(resolveGallery(name,'APL-IP16-WHT'),null,name);
for(const sku of ['APL-IP16-BLK-WHT','APL-IP16-BLACK-SLV','APL-IP16-BLK/WHITE'])assert.equal(resolveGallery('iPhone 16',sku),null,sku+' has conflicting suffixes');
assert.equal(resolveGallery('iPhone 16','APL-IP16-BLK-BLACK')?.variant.color,'black','Equivalent repeated hints are not conflicts');

// Only a delimited final SKU token is a color hint. Embedded codes are opaque.
for(const sku of ['APLBLK','APL-IP17P256BLK','APL-IP17P-BLK-256','BLK','SM-S948BZKCINS']){
 const context=productPhotoContext('iPhone 17 Pro',sku);
 assert.equal(context.color,'',sku);assert.equal(context.colorSource,'',sku);
 const reference=resolveGallery('iPhone 17 Pro',sku);
 assert.equal(reference?.colorSpecified,false);assert.equal(reference?.colorMatched,false);assert.equal(reference?.matchType,'model-reference');
}
for(const [token,color] of Object.entries({BLK:'black',SLV:'silver',BLU:'blue',GRY:'gray',GREY:'gray',GRN:'green',WHT:'white',ORG:'orange',PNK:'pink',GLD:'gold'})){
 assert.deepEqual(productPhotoContext('  Exact device  ',`MODEL-128-${token}`),{name:'Exact device '+color,color,colorSource:'sku',colorConflict:false});
}
assert.deepEqual(productPhotoContext('iPhone 16 White','APL-IP16-BLK'),{name:'iPhone 16 White',color:'white',colorSource:'name',colorConflict:false});
assert.deepEqual(productPhotoContext('iPhone 16','APL-IP16-BLK-SLV'),{name:'iPhone 16 black silver',color:'',colorSource:'sku',colorConflict:true});
assert.equal(resolveGallery(productPhotoContext('iPhone 16','APL-IP16-BLK-SLV').name),null,'Context must not turn a conflict into a reference');

// Orthographic aliases are safe; broader color families are deliberately not.
for(const color of ['Mist Blue','mistblue','MIST-BLUE','mist_blue']){
 const match=resolveGallery('Apple iPhone 17 '+color);
 assert.equal(match?.variant.color,'mistblue',color);assert.equal(match?.requestedColor,'mist blue');assert.equal(match?.colorMatched,true);assert.equal(match?.colorSource,'name');
}
assert.equal(resolveGallery('iPhone 17 Mist Blue')?.matchType,'color-alias');
assert.equal(resolveGallery('iPhone 17 mistblue')?.matchType,'exact-color');
assert.equal(resolveGallery('iPhone 17','APL-IP17-MIST-BLUE')?.variant.color,'mistblue');
assert.equal(requestedColor('Device Grey'),'gray');assert.equal(normalizeColor('grey'),normalizeColor('gray'));assert.equal(normalizeColor('Space Grey'),'space gray');
assert.equal(requestedColor('iPhone 17 Mistblue / Mist Blue'),'mist blue');
assert.equal(resolveGallery('iPhone 16 Black Titanium'),null,'A named finish is not its broader color family');
assert.equal(resolveGallery('Galaxy S26 Silver'),null,'Silver is not silver shadow');
assert.equal(resolveGallery('Galaxy S26 Blue'),null,'Blue is not sky blue');
assert.equal(resolveGallery('Galaxy S26 Pink Gold')?.variant.color,'pink gold');
assert.equal(resolveGallery('Galaxy S26 Silver Shadow')?.variant.color,'silver shadow');

// Manufacturer references can carry a desired color, but cannot verify it.
const pixel=resolveGallery('Google Pixel 10','GOO-P10-128-GRN');
assert.equal(pixel?.variant.color,'Manufacturer reference');assert.equal(pixel?.requestedColor,'green');assert.equal(pixel?.colorSource,'sku');assert.equal(pixel?.colorSpecified,true);assert.equal(pixel?.colorMatched,false);assert.equal(pixel?.matchType,'model-reference');
assert.equal(resolveGallery('Google Pixel 10 Gray')?.colorMatched,false);
const noColor=resolveGallery('iPhone 17 Pro');assert.equal(noColor?.matchType,'model-reference');assert.equal(noColor?.requestedColor,'');assert.equal(noColor?.colorSource,'');

// SKU colors cannot make an unsupported generation or sibling variant exact.
for(const name of ['iPhone 15','iPhone 16 Pro','iPhone 17 Plus','iPhone 17 Pro Max','Galaxy S25','Galaxy S25 Ultra','Galaxy S26+','Galaxy S26 Plus','Galaxy S26 FE','Pixel 9','Pixel 10 Pro','Pixel 10 Pro XL','Pixel 10a','MacBook Air M3 13-inch'])assert.equal(resolveGallery(name,'MODEL-256-BLK'),null,name);
for(const [title,name] of [['iPhone 17 Pro Max','iPhone 17 Pro'],['iPhone 16','iPhone 17'],['Galaxy S26 Ultra','Galaxy S26'],['Galaxy S25 Ultra','Galaxy S26 Ultra'],['Pixel 10 Pro','Pixel 10']])assert.equal(catalogTitleMatches(title,name),false,title+' / '+name);
assert.equal(exactPhoneVariant('Samsung Galaxy S26+ 256GB'),'galaxys26plus');
console.log('Passed delimited SKU colors, title priority, conflict abstention, spelling aliases, model references and exact-generation/variant rejection.');
