import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
import {lookupImages} from '@/lib/product-images';
import {lookupIcecatImages} from '@/lib/icecat-images';
import {inferPartNumber} from '@/lib/catalog-matching';
import {lookupManufacturerImages} from '@/lib/catalog-images';
import {compatibleExistingPhotos,PHOTO_LOOKUP_REVISION,photoLookupContext} from '@/lib/photo-policy';
import {readImages,photoIdentifiers,identifyProduct,type PhotoIdentifiers} from '@/lib/product-identification';

export async function POST(req:Request){try{
 sameOrigin(req);
 const body=await req.json() as {ids:string[];refresh?:boolean;provider?:'auto'|'manufacturer'|'icecat'|'web'|'previous';identifiers?:PhotoIdentifiers;sourceUrl?:string};
 if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>3||body.ids.some(id=>typeof id!=='string')||new Set(body.ids).size!==body.ids.length)throw new Error('Select one to three products.');
 const provider=body.provider||'auto';
 if(!['auto','manufacturer','icecat','web','previous'].includes(provider))throw new Error('Choose a photo source.');
 if((body.identifiers||body.sourceUrl)&&body.ids.length!==1)throw new Error('Edit one product at a time.');
 if(body.sourceUrl&&(typeof body.sourceUrl!=='string'||body.sourceUrl.length>2048))throw new Error('Enter a valid manufacturer page URL.');
 const products=await Promise.all(body.ids.map(id=>ownedProduct(req,id)));
 const results=await Promise.all(products.map(async p=>{try{
  const context=photoLookupContext(p),brand=p.brand||identifyProduct(p.name).brand;
  const old=readImages(p.images),ids=photoIdentifiers(provider==='previous'||provider==='web'?p:body.identifiers||p);
  if(!ids.mpn&&!ids.gtin&&!ids.icecat_id)ids.mpn=inferPartNumber(context.name,brand);
  if(provider==='web'){
   const found=await lookupImages(context.name,!!body.refresh);
   return {product:productResponse(p),suggestions:found.images,message:'Unverified web suggestions are for comparison only. They are never automatically added to the gallery.'};
  }
  if(provider==='previous'){
   const previous=readImages(p.photo_backup),trusted=compatibleExistingPhotos({...p,images:previous});
   if(!trusted.length)return {product:productResponse(p),suggestions:previous,message:'Previous photos do not match this product/colour or are unverified. Your gallery was not changed.'};
   const update=await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(trusted),p.images,'suggested',p.id,p.version).run();
   return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message:update.meta.changes?'Previous matching gallery restored. Review the model and colour.':'Product changed during restoration. Your newer edits were kept.'};
  }
  const retained=old.filter(i=>i.origin==='upload'||i.origin==='manual');
  let found:{images:typeof old;state:string;message:string};
  if(context.colorConflict)found={images:[],state:'needs_model',message:'Conflicting colour hints. Correct the name/SKU or supply retailer photos; no colour was guessed.'};
  else if(provider==='auto'&&retained.length)found={images:[],state:'store_photos',message:'Your retailer/supplier photos are kept. Use a specific source to add catalog views.'};
  else if(provider==='icecat')found=await lookupIcecatImages(context.name,brand,ids,!!body.refresh);
  else{
   found=await lookupManufacturerImages(context.name,!!body.refresh,body.sourceUrl);
   // Missing catalog credentials or an empty catalog must not hide bundled photos.
   if(provider==='auto'&&!found.images.length&&!body.sourceUrl){
    if(ids.gtin||ids.icecat_id||ids.mpn&&brand){
     const catalog=await lookupIcecatImages(context.name,brand,ids,!!body.refresh);
     found=catalog.images.length?catalog:{...catalog,message:found.message+' '+catalog.message};
    }else found={...found,message:found.message+' For reliable photos, import Image URL links from your supplier, or add a barcode / manufacturer part number. A store SKU alone is not a catalog identifier.'};
   }
  }
  const candidates=found.images.map(i=>({...i,url:i.objectKey?'/api/product-media?product='+p.id+'&image='+i.id:i.url}));
  const compatible=compatibleExistingPhotos(p);
  const images=candidates.length?[...retained,...candidates.filter(i=>!retained.some(r=>r.id===i.id))].slice(0,3):compatible;
  const changed=JSON.stringify(images)!==p.images,backup=changed&&old.length?p.images:p.photo_backup;
  const state=images.length?(retained.length?'store_photos':candidates.length?'matched':p.image_state):found.state;
  const update=await database().prepare('UPDATE products SET images=?,photo_backup=?,image_state=?,photo_message=?,photo_revision=?,photo_checked_at=?,gtin=?,mpn=?,icecat_id=?,version=version+1 WHERE id=? AND version=?')
   .bind(JSON.stringify(images),backup,state,found.message,PHOTO_LOOKUP_REVISION,new Date().toISOString(),ids.gtin,ids.mpn,ids.icecat_id,p.id,p.version).run();
  return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message:update.meta.changes?found.message:'Product changed during lookup. Your newer edits were kept.'};
 }catch{
  const message='Photo lookup could not finish. Your product details and stock are safe. Use Retry missing photos or try this product again.';
  await database().prepare('UPDATE products SET photo_message=?,photo_revision=?,photo_checked_at=?,image_state=? WHERE id=? AND version=?')
   .bind(message,PHOTO_LOOKUP_REVISION,new Date().toISOString(),'lookup_error',p.id,p.version).run();
  return {product:productResponse(await ownedProduct(req,p.id)),suggestions:[],message};
 }}));
 return Response.json({products:results.map(r=>r.product),messages:results.map(r=>r.message),suggestions:results.map(r=>({id:r.product.id,images:r.suggestions}))});
}catch(e){return failure(e);}}
