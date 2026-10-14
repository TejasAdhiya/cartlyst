import assert from 'node:assert/strict';
import {identifyProduct,safeImageUrl,compatibleModel,photoIdentifiers} from '../lib/product-identification.ts';
assert.equal(identifyProduct('iPhone 17 Pro 256GB Cosmic Orange').brand,'Apple');
assert.equal(identifyProduct('iPhone 17 Pro 256GB Cosmic Orange').model,'iPhone 17 Pro');
assert.equal(identifyProduct('Samsung Galaxy S24 128GB Black').brand,'Samsung');
assert.equal(identifyProduct('Mystery item').confidence,'needs-review');
assert.equal(safeImageUrl('https://images.apple.com/test.jpg'),true);
for(const url of ['http://example.com/image.jpg','https://127.0.0.1/image.jpg','https://192.168.1.1/test.png','https://localhost/test.jpg','file:///etc/passwd','javascript:alert(1)','https://user:password@example.com/test.png'])assert.equal(safeImageUrl(url),false);
console.log('Passed product identification, variant normalization and unsafe-photo-link rejection.');

assert.equal(compatibleModel('Apple iPhone 16 Pro','Apple iPhone 16'),false);
assert.equal(compatibleModel('https://example.com/iphone-16-plus.jpg','iPhone 16'),false);
assert.equal(compatibleModel('iPhone 16','iPhone 16'),true);
assert.equal(compatibleModel('iPhone 17 Pro Max','iPhone 17 Pro'),false);
assert.equal(compatibleModel('iPhone 16e','iPhone 16'),false);
assert.equal(photoIdentifiers({gtin:'5397184119709'}).gtin,'5397184119709');
assert.throws(()=>photoIdentifiers({gtin:'APL-16'}));
assert.throws(()=>photoIdentifiers({icecat_id:'https://example.com'}));
console.log('Passed exact iPhone variant rejection and catalog identifier validation.');

assert.equal(compatibleModel('iPhone 16 vs iPhone 16 Pro','iPhone 16'),false);

assert.equal(compatibleModel('https://example.com/iphone%2016%20pro.jpg','iPhone 16'),false);
