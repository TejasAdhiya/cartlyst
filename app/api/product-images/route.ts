import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
import {lookupImages} from '@/lib/product-images';
import {lookupIcecatImages} from '@/lib/icecat-images';
import {readImages,photoIdentifiers,type PhotoIdentifiers} from '@/lib/product-identification';
export async function POST(req:Request){try{
 sameOrigin(req);const body=await req.json() as {ids:string[];refresh?:boolean;provider?:'auto'|'icecat'|'web'|'previous';identifiers?:PhotoIdentifiers};
 if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>3||body.ids.some(id=>typeof id!=='string'))throw new Error('Select one to three products.');
 const requestedProvider=body.provider||'auto';if(!['auto','icecat','web','previous'].includes(requestedProvider))throw new Error('Choose a photo source.');
 if(body.identifiers&&body.ids.length!==1)throw new Error('Edit identifiers for one product at a time.');
 const products=await Promise.all(body.ids.map(id=>ownedProduct(req,id)));
 const results=await Promise.all(products.map(async p=>{
  const ids=photoIdentifiers(body.identifiers||p),provider=requestedProvider==='auto'?(ids.gtin||ids.icecat_id||ids.mpn&&p.brand?'icecat':'web'):requestedProvider,name=p.model&&p.brand?(p.model.toLowerCase().startsWith(p.brand.toLowerCase())?p.model:p.brand+' '+p.model):p.name;
  if(provider==='previous'){
   const previous=readImages(p.photo_backup);if(!previous.length)return {product:productResponse(p),message:'No previous gallery to restore.'};
   await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(previous),p.images,'suggested',p.id,p.version).run();
   return {product:productResponse(await ownedProduct(req,p.id)),message:'Previous gallery restored. Review photos before saving.'};
  }
  const found=provider==='web'?{...await lookupImages(name,!!body.refresh),message:'Web suggestions loaded. Check the exact model and colour.'}:await lookupIcecatImages(name,p.brand,ids,!!body.refresh);
  const old=readImages(p.images),retained=old.filter(i=>i.origin==='upload'||i.origin==='manual'||p.image_state==='confirmed'&&!body.refresh);
  const candidates=found.images.map(i=>i.origin==='icecat'?{...i,url:'/api/product-media?product='+p.id+'&image='+i.id}:i);
  const images=candidates.length?[...retained,...candidates.filter(i=>!retained.some(r=>r.url===i.url))].slice(0,3):old;
  const changed=JSON.stringify(images)!==p.images,state=changed?'suggested':old.length?p.image_state:'needs_photos';
  const update=await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,gtin=?,mpn=?,icecat_id=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(images),changed&&old.length?p.images:p.photo_backup,state,ids.gtin,ids.mpn,ids.icecat_id,p.id,p.version).run();
  return {product:productResponse(await ownedProduct(req,p.id)),message:update.meta.changes?found.message:'Product changed during lookup. Your newer edits were kept.'};
 }));return Response.json({products:results.map(r=>r.product),messages:results.map(r=>r.message)});
}catch(e){return failure(e);}}
