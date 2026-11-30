import {voiceKeys} from '@/lib/web-store-agent';
import {database,failure} from '@/lib/server';
import {categories} from '@/lib/inventory';

const limit=60;
const normalizeSearch=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/g,' ');

export async function GET(request:Request){
 try{
  const params=new URL(request.url).searchParams;
  const query=normalizeSearch(params.get('q')||''),city=normalizeSearch(params.get('city')||''),category=params.get('category')||'All';
  if(query.length>100||city.length>80)return Response.json({error:'Keep searches under 100 characters and locations under 80.'},{status:400});
  if(category!=='All'&&!categories.includes(category))return Response.json({error:'Choose a valid product category.'},{status:400});

  const where=['TRIM(p.name) != \'\'',"COALESCE(s.owner_identity,'')!='cartlyst:practice'"];
  const bindings:unknown[]=[];
  if(category!=='All'){where.push('p.category = ?');bindings.push(category);}
  if(city){where.push('instr(lower(s.city), lower(?)) > 0');bindings.push(city);}
  const terms=query.split(' ').filter(Boolean);
  if(terms.length>10)return Response.json({error:'Search with 10 words or fewer.'},{status:400});
  const searchable=['p.name','p.brand','p.model','p.sku','p.category','s.retailer','s.name','s.city'];
  for(const term of terms){where.push('('+searchable.map(column=>`instr(lower(COALESCE(${column},'')), lower(?)) > 0`).join(' OR ')+')');for(let i=0;i<searchable.length;i++)bindings.push(term);}
  bindings.push(limit+1);
  const result=await database().prepare(`SELECT p.id,p.name,p.category,p.brand,p.price,p.offer,p.quantity,s.name AS store_name,s.retailer,s.city,s.id AS store_id,a.id AS agent_id
   FROM products p INNER JOIN stores s ON s.id=p.store_id LEFT JOIN web_store_agents a ON a.store_id=s.id AND a.status!='deleting'
   WHERE ${where.join(' AND ')}
   ORDER BY CASE WHEN p.quantity>0 THEN 0 WHEN p.quantity IS NULL THEN 1 ELSE 2 END, s.city COLLATE NOCASE, s.name COLLATE NOCASE, p.name COLLATE NOCASE
   LIMIT ?`).bind(...bindings).all<{
    id:string;name:string;category:string;brand:string;price:number|null;offer:string;quantity:number|null;store_name:string;retailer:string;city:string;store_id:string;agent_id:string|null;
   }>();
  const rows=result.results||[],hasMore=rows.length>limit;
  const products=rows.slice(0,limit).map(product=>({
   id:product.id,name:product.name,category:product.category,brand:product.brand||'',price:product.price,offer:product.offer||'',
   availability:product.quantity===null?'unknown':product.quantity===0?'out-of-stock':product.quantity<=5?'low-stock':'in-stock',
   store_id:product.store_id,agent_id:product.agent_id,store:product.store_name,retailer:product.retailer,city:product.city,
  }));
 const keys=voiceKeys();
  return Response.json({products,limit,hasMore,webCallsEnabled:!!keys.privateKey&&!!keys.publicKey},{headers:{'Cache-Control':'no-store'}});
 }catch(error){return failure(error);}
}
