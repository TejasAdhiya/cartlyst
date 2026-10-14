import {database,hash,cookie,admin,sameOrigin,secureCookie,failure,localPrototype,ownerIdentity} from '@/lib/server';
export async function GET(req:Request){try{
 const isAdmin=await admin(req),local=localPrototype(),token=cookie(req,'cl_retailer'),identity=ownerIdentity(req);const ownerHash=token?await hash(token):'';
 if(!isAdmin&&!local&&!token&&!identity)return Response.json({stores:[],localPrototype:false});
 if(token&&identity)await database().prepare('UPDATE stores SET owner_identity=? WHERE owner_hash=? AND owner_identity IS NULL').bind(identity,ownerHash).run();
 const rows=await database().prepare('SELECT s.id,s.name,s.retailer,s.city,s.address,s.phone,s.created_at,s.updated_at,s.owner_hash,s.owner_identity,COUNT(p.id) AS product_count,COALESCE(SUM(p.quantity),0) AS units,SUM(CASE WHEN p.quantity IS NOT NULL AND p.quantity<=5 THEN 1 ELSE 0 END) AS low_stock FROM stores s LEFT JOIN products p ON p.store_id=s.id '+(isAdmin||local?'':'WHERE (s.owner_hash=? OR s.owner_identity=?) ')+'GROUP BY s.id ORDER BY s.created_at DESC').bind(...(isAdmin||local?[]:[ownerHash,identity])).all();
 return Response.json({localPrototype:local,stores:rows.results.map(({owner_hash,owner_identity,...row})=>({...row,can_manage:local||isAdmin||owner_hash===ownerHash||!!identity&&owner_identity===identity}))},{headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e);}}
export async function POST(req:Request){try{sameOrigin(req);const data=await req.json() as Record<string,string>;if(!data||typeof data!=='object')throw new Error('Please fill in all store details.');
 for(const field of ['name','retailer','city','address','phone'])if(typeof data[field]!=='string'||!data[field].trim()||data[field].length>300)throw new Error('Please fill in all store details.');
 if(!/^[+\d\s()-]{7,20}$/.test(data.phone))throw new Error('Enter a valid store phone number.');
 const token=cookie(req,'cl_retailer')||crypto.randomUUID()+crypto.randomUUID(),id=crypto.randomUUID(),now=new Date().toISOString();
 await database().prepare('INSERT INTO stores (id,name,retailer,city,address,phone,owner_hash,owner_identity,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id,data.name.trim(),data.retailer.trim(),data.city.trim(),data.address.trim(),data.phone.trim(),await hash(token),ownerIdentity(req),now,now).run();
 return Response.json({id},{headers:{'Set-Cookie':secureCookie(req,'cl_retailer',token,31536000)}});
}catch(e){return failure(e);}}
