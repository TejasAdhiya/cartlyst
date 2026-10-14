import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
import {lookupImages} from '@/lib/product-images';
import {lookupIcecatImages} from '@/lib/icecat-images';
import {inferPartNumber} from '@/lib/catalog-matching';
import {lookupManufacturerImages} from '@/lib/catalog-images';
import {readImages,photoIdentifiers,identifyProduct,type PhotoIdentifiers} from '@/lib/product-identification';
export async function POST(req:Request){try{
 sameOrigin(req);const body=await req.json() as {ids:string[];refresh?:boolean;provider?:'auto'|'manufacturer'|'icecat'|'web'|'previous';identifiers?:PhotoIdentifiers;sourceUrl?:string};
 if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>3||body.ids.some(id=>typeof id!=='string')||new Set(body.ids).size!==body.ids.length)throw new Error('Select one to three products.');
 const requestedProvider=body.provider||'auto';if(!['auto','manufacturer','icecat','web','previous'].includes(requestedProvider))throw new Error('Choose a photo source.');
 if((body.identifiers||body.sourceUrl)&&body.ids.length!==1)throw new Error('Edit one product at a time.');if(body.sourceUrl&&(typeof body.sourceUrl!=='string'||body.sourceUrl.length>2048))throw new Error('Enter a valid manufacturer page URL.');
 const products=await Promise.all(body.ids.map(id=>ownedProduct(req,id)));
 const results=await Promise.all(products.map(async p=>{try{
  const lookupName=p.model&&p.model!==identifyProduct(p.name).model?(identifyProduct(p.name).brand+' '+p.model).trim():p.name;const old=readImages(p.images),ids=photoIdentifiers(requestedProvider==='previous'||requestedProvider==='web'?p:body.identifiers||p);if(!ids.mpn&&!ids.gtin&&!ids.icecat_id)ids.mpn=inferPartNumber(lookupName,identifyProduct(p.name).brand||p.brand);const hasId=!!(ids.gtin||ids.icecat_id||ids.mpn&&p.brand),provider=requestedProvider==='auto'?(body.sourceUrl?'manufacturer':hasId?'icecat':'manufacturer'):requestedProvider;
  if(provider==='web'){const found=await lookupImages(p.name,!!body.refresh);return {product:productResponse(p),suggestions:found.images,message:'Legacy web suggestions are unverified. They are available for comparison and are never automatically added to your gallery.'};}
  if(provider==='previous'){const previous=readImages(p.photo_backup),trusted=previous.filter(i=>i.origin!=='web');if(!trusted.length)return {product:productResponse(p),suggestions:previous,message:'Previous web suggestions are kept for comparison. Upload real store photos or use a manufacturer match.'};
   const update=await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(trusted),p.images,'suggested',p.id,p.version).run();return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message:update.meta.changes?'Previous gallery restored. Review the model and colour.':'Product changed during restoration. Your newer edits were kept.'};
  }
  const found=provider==='icecat'?await lookupIcecatImages(lookupName,identifyProduct(p.name).brand||p.brand||'',ids,!!body.refresh):await lookupManufacturerImages(lookupName,!!body.refresh,body.sourceUrl);
  const retained=old.filter(i=>i.origin==='upload'||i.origin==='manual');
  const candidates=found.images.map(i=>({...i,url:i.objectKey?'/api/product-media?product='+p.id+'&image='+i.id:i.url}));
  const previousTrusted=old.filter(i=>i.origin!=='web');
  const images=candidates.length?[...retained,...candidates.filter(i=>!retained.some(r=>r.id===i.id))].slice(0,3):previousTrusted;
  const changed=JSON.stringify(images)!==p.images,backup=changed&&old.length?p.images:p.photo_backup;
  const state=images.length?(candidates.length?'matched':retained.length?'store_photos':p.image_state):found.state;
  const update=await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,photo_message=?,photo_revision=4,photo_checked_at=?,gtin=?,mpn=?,icecat_id=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(images),backup,state,found.message,new Date().toISOString(),ids.gtin,ids.mpn,ids.icecat_id,p.id,p.version).run();
  return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message:update.meta.changes?found.message:'Product changed during lookup. Your newer edits were kept.'};
 }catch{const message='Photo lookup could not finish. Your product details and stock are safe. Try again.';await database().prepare('UPDATE products SET photo_message=?,photo_revision=4,photo_checked_at=? WHERE id=? AND version=?').bind(message,new Date().toISOString(),p.id,p.version).run();return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message};}}));
 return Response.json({products:results.map(r=>r.product),messages:results.map(r=>r.message),suggestions:results.map(r=>({id:r.product.id,images:r.suggestions}))});
}catch(e){return failure(e);}}
