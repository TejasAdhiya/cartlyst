import { admin, canManage, cookie, database, failure, hash, localPrototype, ownerIdentity, sameOrigin, secureCookie } from '@/lib/server';
import {ensureWebAgent,syncWebAgent} from '@/lib/web-store-agent';

export async function GET(request: Request) {
  try {
    const isAdmin = await admin(request);
    const local = localPrototype();
    const token = cookie(request, 'cl_retailer');
    const identity = ownerIdentity(request);
    const ownerHash = token ? await hash(token) : '';
    if (!isAdmin && !local && !token && !identity) return Response.json({ stores: [], localPrototype: false });
    if (token && identity) {
      await database().prepare('UPDATE stores SET owner_identity=? WHERE owner_hash=? AND owner_identity IS NULL').bind(identity, ownerHash).run();
    }

    const rows = await database().prepare(`SELECT s.id,s.name,s.retailer,s.city,s.address,s.created_at,s.updated_at,s.owner_hash,s.owner_identity,
        COUNT(p.id) AS product_count,COALESCE(SUM(p.quantity),0) AS units,
        SUM(CASE WHEN p.quantity IS NOT NULL AND p.quantity<=5 THEN 1 ELSE 0 END) AS low_stock
      FROM stores s LEFT JOIN products p ON p.store_id=s.id ${isAdmin || local ? '' : 'WHERE (s.owner_hash=? OR s.owner_identity=?)'}
      GROUP BY s.id ORDER BY s.created_at DESC`).bind(...(isAdmin || local ? [] : [ownerHash, identity])).all();
    return Response.json({
      localPrototype: local,
      stores: rows.results.map(({ owner_hash, owner_identity, ...store }) => ({
        ...store,
        can_manage: local || isAdmin && owner_identity === 'cartlyst:demo' || !!ownerHash && owner_hash === ownerHash || !!identity && owner_identity === identity,
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const data = await request.json() as Record<string, unknown>;
    for (const field of ['name', 'retailer', 'city', 'address']) {
      if (typeof data?.[field] !== 'string' || !data[field].trim() || data[field].length > 300) throw new Error('Please fill in all store details.');
    }
    const name = data.name as string;
    const retailer = data.retailer as string;
    const city = data.city as string;
    const address = data.address as string;
    const token = cookie(request, 'cl_retailer') || crypto.randomUUID() + crypto.randomUUID();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await database().batch([database().prepare(`INSERT INTO stores (id,name,retailer,city,address,phone,owner_hash,owner_identity,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(id, name.trim(), retailer.trim(), city.trim(), address.trim(),'',await hash(token), ownerIdentity(request), now, now),database().prepare('INSERT INTO web_store_agents(id,store_id,updated_at) VALUES(?,?,?)').bind(crypto.randomUUID(),id,now)]);
    let agent=await ensureWebAgent(id);try{agent=await syncWebAgent(id);}catch{/* Preserve the store and its agent identity if Vapi setup needs a retry. */}
    return Response.json({ id,agentId:agent.id,agentStatus:agent.status }, { headers: { 'Set-Cookie': secureCookie(request, 'cl_retailer', token, 31536000) } });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  try {
    sameOrigin(request);
    const data = await request.json() as Record<string, unknown>;
    const id = typeof data.id === 'string' ? data.id : '';
    if (!id) throw new Error('Select a store to update.');
    if (!await canManage(request, id)) return Response.json({ error: 'Only this store’s retailer can update its address.' }, { status: 403 });
    const address = typeof data.address === 'string' ? data.address.trim() : '';
    const city = typeof data.city === 'string' ? data.city.trim() : '';
    if (!address || address.length > 300 || !city || city.length > 300) throw new Error('Enter a valid store address and city.');
    await database().prepare('UPDATE stores SET address=?,city=?,updated_at=? WHERE id=?')
      .bind(address, city, new Date().toISOString(), id).run();
    return Response.json({ id, address, city });
  } catch (error) {
    return failure(error);
  }
}
