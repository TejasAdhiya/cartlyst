import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{sameOrigin(req);const {id}=await params,p=await ownedProduct(req,id),body=await req.json() as {delta:number;quantity?:number;version?:number;actionId:string};
 const setting=body.quantity!==undefined;
 if(typeof body.actionId!=='string'||! /^[a-f0-9-]{36}$/i.test(body.actionId)||(setting?(!Number.isSafeInteger(body.quantity)||body.quantity!<0||body.quantity!>100000000||!Number.isSafeInteger(body.version)):(!Number.isSafeInteger(body.delta)||!body.delta||Math.abs(body.delta)>1000000))||(body.version!==undefined&&!Number.isSafeInteger(body.version)))throw new Error('Enter a valid stock adjustment.');
 const db=database(),now=new Date().toISOString();await db.batch([
 setting
 ? db.prepare('INSERT INTO stock_events (id,product_id,delta,before_qty,before_known,after_qty,applied,created_at) SELECT ?,id,?-COALESCE(quantity,0),COALESCE(quantity,0),quantity IS NOT NULL,?,0,? FROM products WHERE id=? AND version=? ON CONFLICT(id) DO NOTHING').bind(body.actionId,body.quantity,body.quantity,now,id,body.version)
 : db.prepare('INSERT INTO stock_events (id,product_id,delta,before_qty,after_qty,applied,created_at) SELECT ?,id,?,quantity,quantity+?,0,? FROM products WHERE id=? AND quantity IS NOT NULL AND quantity+? BETWEEN 0 AND 100000000 AND (? IS NULL OR version=?) ON CONFLICT(id) DO NOTHING').bind(body.actionId,body.delta,body.delta,now,id,body.delta,body.version??null,body.version??null),
 db.prepare('UPDATE products SET quantity=(SELECT after_qty FROM stock_events WHERE id=?),version=version+1 WHERE id=? AND EXISTS(SELECT 1 FROM stock_events WHERE id=? AND product_id=? AND applied=0)').bind(body.actionId,id,body.actionId,id),
 db.prepare('UPDATE stock_events SET applied=1 WHERE id=? AND product_id=?').bind(body.actionId,id)
 ]);
 const event=await db.prepare('SELECT id,product_id,delta,before_qty,before_known,after_qty,created_at FROM stock_events WHERE id=?').bind(body.actionId).first<{id:string;product_id:string;delta:number;before_qty:number;before_known:number;after_qty:number;created_at:string}>();
 if(!event&&body.version!==undefined&&(await ownedProduct(req,id)).version!==body.version)return Response.json({error:'Stock changed while you were reviewing. Reload the latest quantity and try again.'},{status:409});
 if(!event)throw new Error(p.quantity===null?'Set the current stock quantity before adjusting it.':'This adjustment would make stock negative or exceed the limit.');
 if(event.product_id!==id||(setting?event.after_qty!==body.quantity:event.delta!==body.delta))throw new Error('That adjustment identifier was already used.');
 await db.prepare('UPDATE stores SET updated_at=? WHERE id=?').bind(now,p.store_id).run();return Response.json({product:productResponse(await ownedProduct(req,id)),event:{id:event.id,name:p.name,before:event.before_known?event.before_qty:null,after:event.after_qty,at:event.created_at}});
}catch(e){return failure(e);}}
