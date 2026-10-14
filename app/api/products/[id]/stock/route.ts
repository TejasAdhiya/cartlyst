import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){try{sameOrigin(req);const {id}=await params,p=await ownedProduct(req,id),body=await req.json() as {delta:number;actionId:string};if(!Number.isSafeInteger(body.delta)||!body.delta||Math.abs(body.delta)>1000000||typeof body.actionId!=='string'||! /^[a-f0-9-]{36}$/i.test(body.actionId))throw new Error('Enter a valid stock adjustment.');
 const db=database(),now=new Date().toISOString();await db.batch([
 db.prepare('INSERT INTO stock_events (id,product_id,delta,before_qty,after_qty,applied,created_at) SELECT ?,id,?,quantity,quantity+?,0,? FROM products WHERE id=? AND quantity IS NOT NULL AND quantity+? BETWEEN 0 AND 100000000 ON CONFLICT(id) DO NOTHING').bind(body.actionId,body.delta,body.delta,now,id,body.delta),
 db.prepare('UPDATE products SET quantity=quantity+?,version=version+1 WHERE id=? AND EXISTS(SELECT 1 FROM stock_events WHERE id=? AND product_id=? AND applied=0)').bind(body.delta,id,body.actionId,id),
 db.prepare('UPDATE stock_events SET applied=1 WHERE id=? AND product_id=?').bind(body.actionId,id)
 ]);
 const event=await db.prepare('SELECT product_id,delta FROM stock_events WHERE id=?').bind(body.actionId).first<{product_id:string;delta:number}>();if(!event)throw new Error(p.quantity===null?'Set the current stock quantity before adjusting it.':'This adjustment would make stock negative or exceed the limit.');if(event.product_id!==id||event.delta!==body.delta)throw new Error('That adjustment identifier was already used.');
 await db.prepare('UPDATE stores SET updated_at=? WHERE id=?').bind(now,p.store_id).run();return Response.json({product:productResponse(await ownedProduct(req,id))});
}catch(e){return failure(e);}}
