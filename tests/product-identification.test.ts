import assert from 'node:assert/strict';
import {identifyProduct,safeImageUrl} from '../lib/product-identification.ts';
assert.equal(identifyProduct('iPhone 17 Pro 256GB Cosmic Orange').brand,'Apple');
assert.equal(identifyProduct('iPhone 17 Pro 256GB Cosmic Orange').model,'iPhone 17 Pro');
assert.equal(identifyProduct('Samsung Galaxy S24 128GB Black').brand,'Samsung');
assert.equal(identifyProduct('Mystery item').confidence,'needs-review');
assert.equal(safeImageUrl('https://images.apple.com/test.jpg'),true);
for(const url of ['http://example.com/image.jpg','https://127.0.0.1/image.jpg','https://192.168.1.1/test.png','https://localhost/test.jpg','file:///etc/passwd','javascript:alert(1)','https://user:password@example.com/test.png'])assert.equal(safeImageUrl(url),false);
console.log('Passed product identification, variant normalization and unsafe-photo-link rejection.');
