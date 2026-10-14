import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const result=await build({entryPoints:['lib/image-storage.ts'],bundle:true,format:'esm',platform:'node',write:false,plugins:[{name:'storage-fixture',setup(build){build.onResolve({filter:/^\.\/server$/},()=>({path:'fixture',namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const bucket=()=>globalThis.__testBucket;'}));}}]});
const {storeTrustedImages,trustedImageAddress}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const manifest=JSON.parse(fs.readFileSync('lib/manufacturer-gallery.json','utf8'));const image=manifest[0].variants[0].images.find(i=>i.asset.endsWith('.png'));const bytes=fs.readFileSync('public'+image.asset);let stored=0;globalThis.__testBucket={head:async()=>null,put:async()=>{stored++;}};const original=globalThis.fetch;
try{
 assert.equal(trustedImageAddress('https://127.0.0.1/private'),false);assert.equal(trustedImageAddress('https://images.samsung.com.evil.example/image'),false);
 globalThis.fetch=async()=>new Response(bytes,{headers:{'content-type':'image/png'}});let photos=await storeTrustedImages([{url:'https://images.samsung.com/a',label:'Front'},{url:'https://images.samsung.com/b',label:'Duplicate'}],'manufacturer','https://www.samsung.com','Test');assert.equal(photos.length,1);assert.equal(photos[0].width,image.width);
 globalThis.fetch=async()=>new Response('<html>not a product photo</html>',{headers:{'content-type':'image/jpeg'}});assert.equal((await storeTrustedImages([{url:'https://images.samsung.com/a',label:'Bad'}],'manufacturer','source','Test')).length,0);
 globalThis.fetch=async()=>new Response(null,{status:302,headers:{location:'https://127.0.0.1/private'}});assert.equal((await storeTrustedImages([{url:'https://images.samsung.com/a',label:'Redirect'}],'manufacturer','source','Test')).length,0);
 globalThis.fetch=async()=>new Response(bytes,{headers:{'content-length':String(6*1024*1024)}});assert.equal((await storeTrustedImages([{url:'https://images.samsung.com/a',label:'Oversized'}],'manufacturer','source','Test')).length,0);
 globalThis.fetch=async address=>{if(address.endsWith('/bad'))throw new DOMException('Timeout','AbortError');return new Response(bytes);};photos=await storeTrustedImages([{url:'https://images.samsung.com/bad',label:'Timeout'},{url:'https://images.samsung.com/good',label:'Good'}],'manufacturer','source','Test');assert.equal(photos.length,1);assert.equal(photos[0].label,'Good');
 const tooSmall=Buffer.from(bytes);tooSmall.writeUInt32BE(80,16);tooSmall.writeUInt32BE(80,20);globalThis.fetch=async()=>new Response(tooSmall);assert.equal((await storeTrustedImages([{url:'https://images.samsung.com/a',label:'Tiny'}],'manufacturer','source','Test')).length,0);
 console.log('Passed duplicate bytes, false image MIME, private redirects, oversized downloads, timeout isolation, small-image rejection and trusted-host boundaries.');
}finally{globalThis.fetch=original;delete globalThis.__testBucket;}
