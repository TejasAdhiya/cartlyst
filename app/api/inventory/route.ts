import {validateKnowledge} from '@/lib/agent-knowledge';
import {syncWebAgent} from '@/lib/web-store-agent';
import {database,bucket,admin,canManage,sameOrigin,failure} from '@/lib/server';
import {productResponse,type ProductRow} from '@/lib/product-server';
import {categories} from '@/lib/inventory';
import {identifyProduct,photoIdentifiers} from '@/lib/product-identification';
import {prepareImportedPhotos,supplierProductPhotos} from '@/lib/photo-policy';
export async function GET(req:Request){try{const id=new URL(req.url).searchParams.get('store');if(!id)throw new Error('Select a store.');if(!await admin(req)&&!await canManage(req,id))return Response.json({error:'Store access is required.'},{status:403});
 const db=database();const [products,imports,updates]=await Promise.all([db.prepare('SELECT * FROM products WHERE store_id=? ORDER BY category,name').bind(id).all(),db.prepare('SELECT id,filename,count,created_at FROM imports WHERE store_id=? ORDER BY created_at DESC LIMIT 10').bind(id).all(),db.prepare('SELECT e.id,p.name,CASE WHEN e.before_known=1 THEN e.before_qty END AS before,e.after_qty AS after,e.created_at AS at FROM stock_events e JOIN products p ON p.id=e.product_id WHERE p.store_id=? AND e.applied=1 ORDER BY e.created_at DESC,e.id DESC LIMIT 50').bind(id).all()]);return Response.json({updates:updates.results,products:products.results.map(p=>productResponse(p as unknown as ProductRow)),imports:imports.results},{headers:{'Cache-Control':'no-store'}});}catch(e){return failure(e);}}
export async function POST(req:Request){
 let objectKey:string|undefined;
 try{sameOrigin(req);const form=await req.formData(),id=String(form.get('store')||'');if(!await canManage(req,id)&&!await admin(req))return Response.json({error:'Store access is required.'},{status:403});
 const file=form.get('file');if(!(file instanceof File)||file.size===0||file.size>5*1024*1024||! /\.(xlsx|xls|csv)$/i.test(file.name))throw new Error('Choose an Excel or CSV file smaller than 5 MB.');
 const raw=form.get('products');if(typeof raw!=='string'||raw.length>1000000)throw new Error('Inventory is too large.');const products=JSON.parse(raw);
 if(!Array.isArray(products)||!products.length||products.length>500)throw new Error('Import between 1 and 500 products at a time.');
 for(const p of products){photoIdentifiers(p);validateKnowledge(p.agent_knowledge);
 if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>300||!categories.includes(p.category))throw new Error('Check product names and categories.');
 if(p.quantity!==null&&(!Number.isSafeInteger(p.quantity)||p.quantity<0||p.quantity>100000000))throw new Error('Check stock quantities.');
 if(p.price!==null&&(!Number.isFinite(p.price)||p.price<0||p.price>100000000))throw new Error('Check prices.');
  if(typeof p.sku!=='string'||p.sku.length>200||typeof p.offer!=='string'||p.offer.length>1000)throw new Error('Check SKU and offer lengths.');
  supplierProductPhotos(p);
 }
 const db=database(),now=new Date().toISOString(),importId=crypto.randomUUID();objectKey='inventory/'+id+'/'+importId;
 const previous=(await db.prepare('SELECT * FROM products WHERE store_id=?').bind(id).all()).results;
 const productKey=(p:{sku:unknown;name:unknown})=>String(p.sku).trim().toLowerCase()+'|'+String(p.name).trim().toLowerCase();
 const previousMap=new Map(previous.map(p=>[productKey(p as {sku:unknown;name:unknown}),p]));
 const seen=new Set<string>();const incomingIds:string[]=[];
 await bucket().put(objectKey,await file.arrayBuffer(),{httpMetadata:{contentType:file.type||'application/octet-stream'}});
  const inserts=products.map(p=>{
   const identity=identifyProduct(p.name),key=productKey(p),old=seen.has(key)?undefined:previousMap.get(key) as ProductRow|undefined;
   seen.add(key);const productId=String(old?.id||crypto.randomUUID());incomingIds.push(productId);
   const photos=prepareImportedPhotos({...p,brand:old?.brand||identity.brand,model:old?.model||identity.model},old);
   return db.prepare(`INSERT INTO products (id,store_id,name,sku,category,quantity,price,offer,brand,model,images,image_state,version,gtin,mpn,icecat_id,photo_revision,photo_message,photo_backup,photo_checked_at,agent_knowledge)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
    name=excluded.name,sku=excluded.sku,category=excluded.category,quantity=excluded.quantity,price=excluded.price,offer=excluded.offer,agent_knowledge=excluded.agent_knowledge,
    brand=CASE WHEN products.brand='' THEN excluded.brand ELSE products.brand END,model=CASE WHEN products.model='' THEN excluded.model ELSE products.model END,
    gtin=CASE WHEN excluded.gtin!='' THEN excluded.gtin ELSE products.gtin END,mpn=CASE WHEN excluded.mpn!='' THEN excluded.mpn ELSE products.mpn END,icecat_id=CASE WHEN excluded.icecat_id!='' THEN excluded.icecat_id ELSE products.icecat_id END,
    images=excluded.images,image_state=excluded.image_state,photo_revision=excluded.photo_revision,photo_message=excluded.photo_message,photo_backup=excluded.photo_backup,photo_checked_at=excluded.photo_checked_at,version=products.version+1`)
    .bind(productId,id,p.name.trim(),p.sku,p.category,p.quantity,p.price,p.offer,identity.brand,identity.model,JSON.stringify(photos.images),photos.image_state,0,p.gtin||'',p.mpn||'',p.icecat_id||'',photos.photo_revision,photos.photo_message,photos.photo_backup||old?.photo_backup||'[]',photos.images.length?now:'',JSON.stringify(validateKnowledge(p.agent_knowledge)));
  });
 await db.batch([db.prepare('DELETE FROM products WHERE store_id=? AND id NOT IN (SELECT value FROM json_each(?))').bind(id,JSON.stringify(incomingIds)),...inserts,db.prepare('INSERT INTO imports (id,store_id,filename,object_key,count,created_at) VALUES (?,?,?,?,?,?)').bind(importId,id,file.name,objectKey,products.length,now),db.prepare('UPDATE stores SET updated_at=? WHERE id=?').bind(now,id)]);
 let agentStatus='ready';try{await syncWebAgent(id);}catch{agentStatus='setup-needed';}
 return Response.json({count:products.length,agentStatus});
 }catch(e){if(objectKey)await bucket().delete(objectKey).catch(()=>{});return failure(e);}
}
