import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:5173';
async function req(path,{cookie='',method='GET',body,headers={}}={}){
 const res=await fetch(base+path,{method,body,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{Origin:base}:{}),...headers}});
 const data=await res.json();return {res,data,cookie:res.headers.get('set-cookie')?.split(';')[0]||''};
}
const json={'Content-Type':'application/json'};
const initial=(await req('/api/stores')).data;const local=initial.localPrototype===true;if(!local)assert.deepEqual(initial.stores,[]);else assert.ok(Array.isArray(initial.stores));
let invalid=await req('/api/stores',{method:'POST',headers:json,body:JSON.stringify({name:''})});assert.equal(invalid.res.status,400);
const created=await req('/api/stores',{method:'POST',headers:json,body:JSON.stringify({name:'QA Store',retailer:'QA Retailer',city:'Bengaluru',address:'Test address',phone:'+91 9876543210'})});assert.equal(created.res.status,200,JSON.stringify(created.data));assert.ok(created.cookie);
const id=created.data.id,retailer=created.cookie;
assert.equal((await req('/api/stores',{cookie:retailer})).data.stores.some(s=>s.id===id),true);
if(!local)assert.equal((await req('/api/inventory?store='+id)).res.status,403);
const products=[{name:'iPhone 17 Pro',sku:'IP17',category:'Phones',quantity:12,price:134900,offer:'Sample offer'},{name:'MacBook Air',sku:'MBA',category:'Laptops',quantity:4,price:99900,offer:''},{name:'Unlisted stock',sku:'UNK',category:'Other',quantity:null,price:null,offer:''}];
function form(rows){const f=new FormData();f.set('store',id);f.set('products',JSON.stringify(rows));f.set('file',new File(['Product Name,Qty\niPhone 17 Pro,12\n'],'inventory.csv',{type:'text/csv'}));return f;}
if(!local)assert.equal((await req('/api/inventory',{method:'POST',body:form(products)})).res.status,403);
const uploaded=await req('/api/inventory',{method:'POST',cookie:retailer,body:form(products)});assert.equal(uploaded.res.status,200,JSON.stringify(uploaded.data));
let inventory=await req('/api/inventory?store='+id,{cookie:retailer});assert.equal(inventory.data.products.length,3);assert.equal(inventory.data.imports.length,1);assert.equal(inventory.data.products.find(p=>p.sku==='UNK').quantity,null);
let invalidUpload=await req('/api/inventory',{method:'POST',cookie:retailer,body:form([{...products[0],quantity:-1}])});assert.equal(invalidUpload.res.status,400);
assert.equal((await req('/api/inventory?store='+id,{cookie:retailer})).data.products.length,3);
const wrong=await req('/api/admin',{method:'POST',headers:json,body:JSON.stringify({password:'wrong-password'})});assert.equal(wrong.res.status,401);
const password=/^ADMIN_PASSWORD=(.*)$/m.exec(readFileSync('.env','utf8'))[1].trim();
const login=await req('/api/admin',{method:'POST',headers:json,body:JSON.stringify({password})});assert.equal(login.res.status,200,JSON.stringify(login.data));assert.ok(login.cookie);
const network=await req('/api/stores',{cookie:login.cookie});const store=network.data.stores.find(s=>s.id===id);assert.equal(store.product_count,3);assert.equal(store.units,16);assert.equal(store.low_stock,1);
assert.equal((await req('/api/inventory?store='+id,{cookie:login.cookie})).data.products.length,3);
assert.equal((await req('/api/admin',{method:'DELETE',cookie:login.cookie})).res.status,200);
console.log('Passed: registration, persistent inventory, validation, replacement safety, admin login and store access isolation.');
