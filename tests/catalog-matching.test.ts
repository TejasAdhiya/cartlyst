import assert from 'node:assert/strict';
import {resolveGallery,catalogTitleMatches,extractProductRecords,exactPhoneVariant} from '../lib/catalog-matching.ts';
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
