import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
import {lookupImages} from '@/lib/product-images';
import {readImages} from '@/lib/product-identification';
export async function POST(req:Request){try{sameOrigin(req);const body=await req.json() as {ids:string[];refresh?:boolean};if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>3||body.ids.some(id=>typeof id!=='string'))throw new Error('Select one to three products.');
 const products=await Promise.all(body.ids.map(id=>ownedProduct(req,id)));
 const results=await Promise.all(products.map(async p=>{try{const found=await lookupImages(p.model&&p.brand?(p.model.toLowerCase().startsWith(p.brand.toLowerCase())?p.model:p.brand+' '+p.model):p.name,!!body.refresh);const retained=readImages(p.images).filter(i=>i.origin!=='web'||p.image_state==='confirmed'&&!body.refresh);const images=[...retained,...found.images.filter(i=>!retained.some(r=>r.url===i.url))].slice(0,3);
 const state=p.image_state==='confirmed'&&retained.length>=2?'confirmed':images.length?'suggested':'needs_photos';
 await database().prepare('UPDATE products SET images=?,image_state=?,brand=?,model=? WHERE id=? AND name=? AND images=?').bind(JSON.stringify(images),state,p.brand||found.identity.brand,p.model||found.identity.model,p.id,p.name,p.images).run();return productResponse(await ownedProduct(req,p.id));}catch{return productResponse(await ownedProduct(req,p.id));}}));
 return Response.json({products:results});
}catch(e){return failure(e);}}
