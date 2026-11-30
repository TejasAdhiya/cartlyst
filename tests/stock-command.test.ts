import assert from 'node:assert/strict';
import {parseStockCommand,stockReply} from '../lib/stock-command.ts';

const products=[
 {id:'pro',name:'Apple iPhone 17 Pro',brand:'Apple',sku:'APL-IP17P-256-BLK'},
 {id:'silver',name:'Apple iPhone 17 Pro',brand:'Apple',sku:'APL-IP17P-256-SLV'},
 {id:'base',name:'Apple iPhone 17',brand:'Apple',sku:'APL-IP17-128-BLU'},
];
const ambiguous=parseStockCommand('Can you please update two pieces of iPhone 17 Pro?',products);
assert.equal(ambiguous.amount,2);
assert.equal(ambiguous.operation,undefined);
assert.deepEqual(ambiguous.candidateIds,['pro','silver']);
const color=parseStockCommand('black',products,ambiguous);
assert.equal(color.productId,'pro');
const clarified=parseStockCommand('sold',products,color);
assert.equal(clarified.amount,2);
assert.equal(clarified.operation,'sold');
assert.equal(clarified.productId,'pro');
assert.equal(parseStockCommand('sold two units of iPhone 17 Pro Max',products).productId,undefined);
assert.equal(parseStockCommand('please set stock for iPhone 17 to 4',products).amount,4);
assert.equal(parseStockCommand('दो पीस iPhone 17 बेच दिए',products).amount,2);
assert.equal(parseStockCommand('received 6 units of APL IP17P 256 SLV',products).productId,'silver');
assert.equal(parseStockCommand('sold two iPhone 17',products).amount,2);
assert.equal(parseStockCommand('sold 14 inch laptop',products).amount,undefined);
assert.equal(stockReply('yes, confirm'), 'confirm');
assert.equal(stockReply('no, cancel'), 'cancel');
assert.notEqual(stockReply('do not confirm'), 'confirm');
console.log('Voice stock parsing covers variant ambiguity, spoken clarification, quantities and confirmation.');
