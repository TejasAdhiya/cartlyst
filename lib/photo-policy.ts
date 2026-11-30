import {catalogKey,normalizeColor,productPhotoContext,resolveGallery} from './catalog-matching.ts';
import {identifyProduct,readImages,safeImageUrl,type ProductImage} from './product-identification.ts';

// Increment when matching rules change so previously attempted rows are repaired.
export const PHOTO_LOOKUP_REVISION=5;
export type PhotoProduct={name:string;sku?:string;brand?:string;model?:string;gtin?:string;mpn?:string;icecat_id?:string;images?:unknown;photo_revision?:number;image_state?:string};
export function photoLookupContext(product:PhotoProduct){
 const identity=identifyProduct(product.name);
 const name=product.model&&product.model!==identity.model?((product.brand||identity.brand)+' '+product.model).trim():product.name;
 return productPhotoContext(name,product.sku||'');
}
export function needsAutomaticPhotoLookup(product:PhotoProduct){return Number(product.photo_revision||0)<PHOTO_LOOKUP_REVISION;}

/** Bundled, verified bytes are usable at import time without waiting for a tab. */
export function bundledProductPhotos(name:string,sku=''):ProductImage[]{
 const resolved=resolveGallery(name,sku);
 if(!resolved||!resolved.variant.images.length||!resolved.variant.images.every(i=>i.asset&&i.width&&i.height&&i.digest))return [];
 return resolved.variant.images.slice(0,3).map(i=>({
  id:i.digest!.slice(0,40),url:i.asset!,origin:'manufacturer',
  sourceUrl:resolved.variant.sourceUrl||resolved.entry.sourceUrl,
  label:i.label,description:i.description,width:i.width,height:i.height,
  matchedModel:resolved.entry.model,color:resolved.variant.color,
  matchType:resolved.matchType,requestedColor:resolved.requestedColor||undefined,
 }));
}
export function galleryMessage(images:ProductImage[]){
 const first=images[0];if(!first)return '';
 return first.matchType==='model-reference'
  ?'Manufacturer model reference for '+first.matchedModel+'. Colour and configuration are not verified against your stock.'
  :'Manufacturer gallery for '+first.matchedModel+' · '+first.color+'. Confirm your stock’s configuration.';
}

/** Remove old web/wrong-variant results, but never discard a retailer's photos. */
export function compatibleExistingPhotos(product:PhotoProduct):ProductImage[]{
 const context=photoLookupContext(product);
 return readImages(product.images).filter(image=>{
  if(image.origin==='upload'||image.origin==='manual')return true;
  if(image.origin==='web'||context.colorConflict||!image.matchedModel)return false;
  if(catalogKey(image.matchedModel)!==catalogKey(context.name))return false;
  if(context.color&&normalizeColor(image.color||'')!==context.color&&!(image.matchType==='model-reference'&&image.color?.toLowerCase()==='manufacturer reference'))return false;
  return true;
 });
}

export function supplierProductPhotos(product:Record<string,unknown>,existing:ProductImage[]=[]):ProductImage[]{
 const values=['image_url','image_url_2','image_url_3'].map(field=>{
  const value=product[field];
  if(value===undefined||value==='')return '';
  if(typeof value!=='string'||!safeImageUrl(value.trim()))throw new Error('Product image links must be public HTTPS URLs.');
  return value.trim();
 }).filter(Boolean);
 return [...new Set(values)].map((url,index)=>existing.find(i=>i.url===url&&(i.origin==='manual'||i.origin==='upload'))||{
  id:crypto.randomUUID(),url,label:'Supplier photo '+(index+1),origin:'manual' as const,
 });
}

/** An empty image column never erases photos saved in an earlier import. */
export function prepareImportedPhotos(product:PhotoProduct&Record<string,unknown>,previous?:PhotoProduct){
 const old=readImages(previous?.images),supplier=supplierProductPhotos(product,old);
 const retained=old.filter(i=>i.origin==='upload'||i.origin==='manual');
 const context=photoLookupContext(product);
 const automatic=context.colorConflict?[]:bundledProductPhotos(context.name);
 const images=supplier.length?supplier:retained.length?retained:automatic;
 return {images,photo_revision:images.length?PHOTO_LOOKUP_REVISION:0,
  image_state:images.length?(supplier.length||retained.length?'store_photos':'matched'):'pending',
  photo_message:images.length?(supplier.length||retained.length?'Retailer/supplier photos. Check these against your stock.':galleryMessage(images)):'Photo matching pending. Add Image URL or an exact barcode / manufacturer part number for reliable coverage.',
  photo_backup:old.length&&JSON.stringify(old)!==JSON.stringify(images)?JSON.stringify(old):undefined};
}
