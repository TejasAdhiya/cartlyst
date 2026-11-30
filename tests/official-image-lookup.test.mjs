import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';

const built=await build({entryPoints:['lib/catalog-images.ts'],bundle:true,format:'esm',platform:'node',write:false,plugins:[{
 name:'official-lookup-fixture',setup(b){
  b.onResolve({filter:/^\.\/server$/},()=>({path:'server',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const database=()=>globalThis.__officialDb;export const bucket=()=>globalThis.__officialBucket;'}));
 },
}]});
const {lookupManufacturerImages}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));
const manifest=JSON.parse(fs.readFileSync('lib/manufacturer-gallery.json','utf8'));
const bytes=fs.readFileSync('public'+manifest[0].variants[0].images[0].asset);
const cache=new Map(),objects=new Map();
globalThis.__officialDb={prepare:sql=>({
 bind(...args){this.args=args;return this;},
 async first(){return cache.get(this.args[0])||null;},
 async run(){assert.match(sql,/INSERT INTO image_cache/);cache.set(this.args[0],{images:this.args[1],updated_at:this.args[3]});return {};},
})};
globalThis.__officialBucket={head:async key=>objects.has(key)?{}:null,put:async(key,value)=>{objects.set(key,value);}};
const name='Logitech MX Master 3S',page='https://www.logitech.com/en-in/shop/p/mx-master-3s',image='https://resource.logitech.com/mx-master-3s-graphite.png';
let calls=[],wrong=false;const original=globalThis.fetch;
const html=text=>new Response(text,{headers:{'content-type':'text/html'}});
globalThis.fetch=async input=>{
 const url=String(input);calls.push(url);
 if(url.startsWith('https://www.bing.com/search?'))return html('<a href="'+page+'">Official page</a>');
 if(url===page)return html('<title>MX Master 3S Wireless Mouse | Logitech</title><script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:wrong?'MX Master 3':'MX Master 3S',brand:'Logitech',color:'Graphite',image:[image]})+'</script>');
 assert.equal(url,image);return new Response(bytes,{headers:{'content-type':'image/png'}});
};
try{
 const first=await lookupManufacturerImages(name);
 assert.equal(first.state,'matched');assert.equal(first.images.length,1);assert.equal(first.images[0].origin,'manufacturer');
 assert.equal(first.images[0].sourceUrl,page);assert.equal(first.images[0].matchedModel,name);assert.equal(first.images[0].matchType,'model-reference');
 assert.ok(first.images[0].objectKey);assert.equal(objects.size,1);assert.equal(calls.length,3);assert.match(first.message,/not verified/);
 calls=[];const cached=await lookupManufacturerImages(name);assert.deepEqual(cached.images,JSON.parse(JSON.stringify(first.images)));assert.equal(calls.length,0,'Stored exact matches do not depend on the internet on subsequent loads');
 calls=[];await lookupManufacturerImages(name,true);assert.equal(calls.length,3,'Explicit refresh retries the official source');
 calls=[];wrong=true;const rejected=await lookupManufacturerImages(name,true);assert.equal(rejected.images.length,0);assert.equal(calls.length,2,'A sibling model must never reach the image downloader');
 calls=[];assert.equal((await lookupManufacturerImages('Dell Inspiron 14')).images.length,0);assert.equal(calls.length,0,'Ambiguous product-family names are not guessed');
 console.log('Passed automatic official discovery → image download/quality validation → storage/cache, no-upload lookup, offline reuse, explicit refresh, and wrong-model/ambiguous-name rejection.');
}finally{globalThis.fetch=original;delete globalThis.__officialDb;delete globalThis.__officialBucket;}
