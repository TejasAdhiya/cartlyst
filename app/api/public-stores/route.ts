import {voiceKeys} from '@/lib/web-store-agent';
import {database} from '@/lib/server';
export async function GET(req:Request){try{
 const query=(new URL(req.url).searchParams.get('q')||'').normalize('NFKC').trim().slice(0,100);
 const rows=await database().prepare(`SELECT s.id,s.name,s.retailer,s.city,s.address,(a.id IS NOT NULL) AS has_agent,a.display_name,a.avatar,COUNT(p.id) product_count
 FROM stores s LEFT JOIN products p ON p.store_id=s.id LEFT JOIN web_store_agents a ON a.store_id=s.id AND a.status!='deleting'
 WHERE COALESCE(s.owner_identity,'')!='cartlyst:practice'
 AND (?='' OR instr(lower(s.name||' '||s.retailer||' '||s.city||' '||s.address),lower(?))>0)
 GROUP BY s.id ORDER BY s.name COLLATE NOCASE LIMIT 101`).bind(query,query).all();
 const keys=voiceKeys();
 return Response.json({stores:rows.results.slice(0,100),hasMore:rows.results.length>100,webCallsEnabled:!!keys.privateKey&&!!keys.publicKey},{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Stores could not be loaded. Please try again.'},{status:503});}}
