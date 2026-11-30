import {cookie,database,hash,sameOrigin,secureCookie} from '@/lib/server';

const headers={'Cache-Control':'no-store'};
const demoId='04449409-c072-450e-afc4-d9e6b28c2d9b';

async function demoAvailable(){
 const store=await database().prepare(`SELECT 1 FROM stores s WHERE id=? AND owner_identity='cartlyst:demo'
  AND EXISTS(SELECT 1 FROM products WHERE store_id=s.id)`).bind(demoId).first();
 return !!store;
}

export async function GET(){
 return Response.json({available:await demoAvailable()},{headers});
}

export async function POST(request:Request){
 try{
  sameOrigin(request);
  if(!await demoAvailable())return Response.json({error:'Demo inventory is being prepared.'},{status:404,headers});
  const token=cookie(request,'cl_retailer')||crypto.randomUUID()+crypto.randomUUID();
  const owner=await hash(token);
  const id='practice-'+owner;
  const db=database();
  const now=new Date().toISOString();
  await db.batch([
   db.prepare(`INSERT INTO stores(id,name,retailer,city,address,phone,owner_hash,owner_identity,created_at,updated_at)
    SELECT ?, 'Andheri practice store',retailer,city,address,'',?,'cartlyst:practice',?,? FROM stores WHERE id=?
    ON CONFLICT(id) DO NOTHING`).bind(id,owner,now,now,demoId),
   db.prepare(`INSERT INTO products(id,store_id,name,sku,category,quantity,price,offer,brand,model,gtin,mpn,icecat_id,agent_knowledge)
    SELECT lower(hex(randomblob(16))),?,p.name,p.sku,p.category,p.quantity,p.price,p.offer,p.brand,p.model,p.gtin,p.mpn,p.icecat_id,p.agent_knowledge
    FROM products p WHERE p.store_id=? AND NOT EXISTS(SELECT 1 FROM products WHERE store_id=?)`).bind(id,demoId,id),
  ]);
  return Response.json({id},{headers:{...headers,'Set-Cookie':secureCookie(request,'cl_retailer',token,31536000)}});
 }catch{
  return Response.json({error:'Could not open the practice store.'},{status:400,headers});
 }
}
