import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';

// Exercise the actual route handlers and SQL, with isolated in-memory D1/R2.
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
for(const name of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+name,'utf8'));
sqlite.prepare('INSERT INTO stores (id,name,retailer,city,address,phone,owner_hash,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').run('store','Fixture store','Fixture retailer','Test','Test','0000000000','fixture','now','now');
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args;}
 bind(...args){return new Statement(this.sql,args);}
 async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args)};}
 execute(){const result=sqlite.prepare(this.sql).run(...this.args);return {meta:{changes:Number(result.changes)}};}
 async run(){return this.execute();}
}
const objects=new Map();
globalThis.__photoFixtures={
 db:{prepare:sql=>new Statement(sql),batch:async statements=>{sqlite.exec('BEGIN');try{const results=statements.map(s=>s.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}},
 bucket:{put:async(key,bytes)=>objects.set(key,bytes),delete:async key=>objects.delete(key),head:async key=>objects.has(key)?{}:null},
};
async function loadRoute(entry){
 const compiled=await build({entryPoints:[entry],bundle:true,format:'esm',platform:'node',write:false,plugins:[{name:'offline-runtime',setup(b){
  b.onResolve({filter:/^(?:@\/lib\/server|\.\/server)$/},()=>({path:'server',namespace:'fixture'}));
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
  b.onResolve({filter:/^@\/lib\/web-store-agent$/},()=>({path:'voice',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='env'?'export const env={};':path==='voice'?'export const syncWebAgent=async()=>({status:"ready"});':`
   export const database=()=>globalThis.__photoFixtures.db;
   export const bucket=()=>globalThis.__photoFixtures.bucket;
   export const admin=async req=>req.headers.get('x-admin')==='yes';
   export const canManage=async(req,id)=>id==='store'&&req.headers.get('x-owner')==='store';
   export const sameOrigin=req=>{if(req.headers.get('origin')!==new URL(req.url).origin)throw new Error('Request origin is not allowed.');};
   export const failure=error=>Response.json({error:error.message},{status:400});
  `}));
 }}]});
 return import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
}
const inventory=await loadRoute('app/api/inventory/route.ts'),photos=await loadRoute('app/api/product-images/route.ts'),editor=await loadRoute('app/api/products/[id]/route.ts');
const origin='https://cartlyst.example';
const headers={origin,'x-owner':'store'};
const originalFetch=globalThis.fetch;let remoteCalls=0;
globalThis.fetch=async()=>{remoteCalls++;throw new Error('Network disabled in offline route tests');};
async function upload(products,owner=true){
 const form=new FormData();form.set('store','store');form.set('products',JSON.stringify(products));form.set('file',new File(['Fixture inventory'],'inventory.csv',{type:'text/csv'}));
 return inventory.POST(new Request(origin+'/api/inventory',{method:'POST',headers:owner?headers:{origin},body:form}));
}
async function read(){const result=await inventory.GET(new Request(origin+'/api/inventory?store=store',{headers}));assert.equal(result.status,200);return result.json();}
async function lookup(ids,extra={}){return photos.POST(new Request(origin+'/api/product-images',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({ids,...extra})}));}
const rows=[
 {name:'Samsung Galaxy S26 5G',sku:'SMS-S26-256-BLK',category:'Phones',quantity:8,price:79999,offer:'Card offer'},
 {name:'Apple iPhone 17 Pro',sku:'APL-IP17P-256-BLK',category:'Phones',quantity:6,price:134900,offer:'Card offer'},
 {name:'Supplier-only model',sku:'SUP-1',category:'Other',quantity:0,price:100,offer:'',image_url:'https://supplier.example/front.jpg',image_url_2:'https://supplier.example/back.jpg'},
];
try{
 assert.equal((await upload(rows,false)).status,403);
 assert.equal((await upload(rows)).status,200);
 let saved=await read();assert.equal(saved.products.length,3);assert.equal(saved.imports.length,1);
 const samsung=saved.products.find(p=>p.sku===rows[0].sku),pro=saved.products.find(p=>p.sku===rows[1].sku),supplier=saved.products.find(p=>p.sku==='SUP-1');
 assert.ok(samsung.images.length,'Bundled photos must be persisted before any browser lookup');
 assert.equal(samsung.images[0].color,'black');assert.equal(samsung.photo_revision,5);
 assert.equal(pro.images.length,0,'Never use an orange photo for a black SKU');
 assert.equal(supplier.images.length,2);assert.equal(supplier.images[0].url,rows[2].image_url);
 assert.equal(supplier.images[0].origin,'manual');assert.equal(supplier.quantity,0);assert.equal(remoteCalls,0);
 const originalIds=saved.products.map(p=>p.id).sort();
 const withoutLinks=rows.map(row=>({...row,image_url:'',image_url_2:''}));
 assert.equal((await upload(withoutLinks)).status,200);saved=await read();
 assert.deepEqual(saved.products.map(p=>p.id).sort(),originalIds);
 assert.deepEqual(saved.products.find(p=>p.id===supplier.id).images,supplier.images,'Re-import without links retains saved photos');
 assert.equal((await upload([{...rows[0],image_url:'https://127.0.0.1/private'}])).status,400);
 assert.equal((await read()).products.length,3,'Invalid photo links cannot replace existing inventory');
 assert.equal((await upload([{...rows[0],image_url:42}])).status,400);
 assert.equal((await read()).imports.length,2);
 const manifest=JSON.parse(readFileSync('lib/manufacturer-gallery.json','utf8'));
 const orangeEntry=manifest.find(p=>p.model==='iPhone 17 Pro'),orangeImage=orangeEntry.variants[0].images[0];
 const wrong=[{id:'old-orange',url:orangeImage.asset,origin:'manufacturer',label:'Old match',matchedModel:'iPhone 17 Pro',color:'cosmic orange'}];
 sqlite.prepare('UPDATE products SET images=?,photo_revision=4 WHERE id=?').run(JSON.stringify(wrong),pro.id);
 let response=await lookup([pro.id]);assert.equal(response.status,200);let data=await response.json();
 assert.equal(data.products[0].images.length,0,'Old wrong-colour matches are removed during migration');
 assert.equal(data.products[0].has_photo_backup,true);assert.equal(data.products[0].quantity,6);assert.equal(data.products[0].price,134900);
 assert.equal(data.products[0].photo_revision,5);assert.ok(remoteCalls>0,'Unbundled exact models try official-page discovery');
 const callsBeforeSupplier=remoteCalls;
 data=await (await lookup([supplier.id])).json();assert.deepEqual(data.products[0].images,supplier.images);
 assert.equal(remoteCalls,callsBeforeSupplier,'Automatic lookup never replaces supplier photos');
 response=await lookup([samsung.id],{identifiers:{gtin:'12345678'}});data=await response.json();
 assert.equal(response.status,200);assert.ok(data.products[0].images.length,'Missing Icecat credentials do not suppress bundled manufacturer photos');
 assert.equal(data.products[0].images[0].color,'black');
 assert.equal((await lookup([samsung.id,samsung.id])).status,400);
 assert.equal((await lookup(['1','2','3','4'])).status,400);
 const denied=await photos.POST(new Request(origin+'/api/product-images',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({ids:[supplier.id]})}));
 assert.equal(denied.status,400);
 const current=(await read()).products.find(p=>p.id===samsung.id);
 const editBody={...current,sku:'SMS-S26-256-WHT'};
 const edit=()=>editor.PATCH(new Request(origin+'/api/products/'+samsung.id,{method:'PATCH',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(editBody)}),{params:Promise.resolve({id:samsung.id})});
 response=await edit();assert.equal(response.status,200);data=await response.json();
 assert.equal(data.product.images.length,0,'SKU-only colour edits invalidate automatic photos');
 assert.equal(data.product.photo_revision,0);assert.equal((await edit()).status,409,'Stale edits never overwrite newer changes');
 globalThis.fetch=async()=>{
  sqlite.prepare('UPDATE products SET quantity=quantity+1,version=version+1 WHERE id=?').run(pro.id);
  throw new Error('Simulate stock update while network lookup is in progress');
 };
 data=await (await lookup([pro.id],{refresh:true})).json();
 assert.equal(data.products[0].quantity,7);assert.match(data.messages[0],/newer edits were kept/);
 assert.equal((await read()).products.find(p=>p.id===supplier.id).images.length,2);
 assert.ok(objects.size>=2,'Original import files use the storage boundary');
 console.log('Passed real import/read/re-import SQL, immediate photos, supplier persistence, invalid-link rollback, old wrong-colour cleanup, provider fallback, access checks, SKU edits, stale saves and lookup/stock concurrency (offline).');
}finally{
 globalThis.fetch=originalFetch;delete globalThis.__photoFixtures;sqlite.close();
}
