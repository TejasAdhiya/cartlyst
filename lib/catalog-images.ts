import {database,bucket} from './server';
import {identifyProduct,type ProductImage} from './product-identification';
import {resolveGallery,catalogKey,extractProductRecords,requestedColor} from './catalog-matching';
import {storeTrustedImages,trustedImageAddress,type SourceImage} from './image-storage';
import {bundledProductPhotos,galleryMessage} from './photo-policy';
import {discoverOfficialGallery,hasDiscoverableModel,type DiscoveredGallery} from './official-image-discovery';
const sources:Record<string,string[]>={Apple:['www.apple.com','support.apple.com'],Samsung:['www.samsung.com'],Sony:['www.sony.co.in'],LG:['www.lg.com'],Dell:['www.dell.com'],Lenovo:['www.lenovo.com'],ASUS:['www.asus.com'],HP:['www.hp.com'],JBL:['www.jbl.com','in.jbl.com'],Logitech:['www.logitech.com'],Google:['store.google.com'],OnePlus:['www.oneplus.in','www.oneplus.com']};
export function trustedProductPage(address:string,brand:string){try{const u=new URL(address);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!!sources[brand]?.includes(u.hostname);}catch{return false;}}
export async function lookupManufacturerImages(name:string,refresh=false,sourceUrl?:string){
 const identity=identifyProduct(name),resolved=resolveGallery(name),cacheKey='trusted-v4:'+name.toLowerCase()+':'+(sourceUrl||'');
 const result=(images:ProductImage[],state:string,message:string)=>({images,identity,state,message});
 if(!sourceUrl&&!resolved&&!hasDiscoverableModel(name))return result([],'needs_model','Add the exact model number or generation. A broad product-family name cannot identify an accurate internet photo.');
 if(!sourceUrl&&resolved&&resolved.variant.images.every(i=>i.asset&&i.width&&i.height&&i.digest)){
  const images=bundledProductPhotos(name);
  return result(images,'matched',galleryMessage(images));
 }
 const cached=await database().prepare('SELECT images,updated_at FROM image_cache WHERE query=?').bind(cacheKey).first<{images:string;updated_at:string}>();
 if(!refresh&&cached&&Date.now()-Date.parse(cached.updated_at)<30*86400000){const images=JSON.parse(cached.images) as ProductImage[];const exists=await Promise.all(images.map(i=>i.objectKey?bucket().head(i.objectKey):null));if(images.length&&exists.every(Boolean))return result(images,'matched',galleryMessage(images));}
 let discovered:DiscoveredGallery|null=null;
 if(!sourceUrl&&!resolved){
  discovered=await discoverOfficialGallery(name);
  if(!discovered)return result([],'needs_model','Automatic internet lookup could not verify an exact product record on an official manufacturer page. No substitute or sibling-model photo was selected. Add the exact model number or retry later.');
 }
 let candidates:SourceImage[]=[];
 const page=sourceUrl||resolved?.entry.sourceUrl||discovered!.page,model=resolved?.entry.model||discovered?.model||name,color=resolved?.variant.color||discovered?.color||requestedColor(name);
 if(sourceUrl){if(!trustedProductPage(sourceUrl,identity.brand))return result([],'needs_model','Use the product page on the detected manufacturer’s official website.');
  try{const r=await fetch(sourceUrl,{redirect:'manual',signal:AbortSignal.timeout(8000)});if(!r.ok)return result([],'unavailable','The manufacturer page could not be read. Upload store photos or try again later.');if(!/text\/html|application\/xhtml\+xml/i.test(r.headers.get('content-type')||'')||Number(r.headers.get('content-length'))>4000000)return result([],'unavailable','Use an HTML product page smaller than 4 MB.');const reader=r.body?.getReader();if(!reader)return result([],'unavailable','The product page is empty.');const chunks:Uint8Array[]=[];let size=0;while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>4000000){await reader.cancel();return result([],'unavailable','The product page is too large.');}chunks.push(item.value);}const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}const html=new TextDecoder().decode(bytes);const wantedColor=requestedColor(name);const records=extractProductRecords(html).filter(p=>typeof p.name==='string'&&catalogKey(p.name)===catalogKey(name)&&(!wantedColor||requestedColor(p.name+' '+String(p.color||''))===wantedColor));if(!records.length)return result([],'needs_model','The page does not identify this exact product. Photos were not selected.');
   const record=records[0],raw=Array.isArray(record.image)?record.image:[record.image];candidates=raw.map(v=>typeof v==='string'?v:v&&typeof v==='object'?String((v as Record<string,unknown>).url||''):'').filter(v=>v&&trustedImageAddress(new URL(v,page).href)).map((url,index)=>({url:new URL(url,page).href,label:'Manufacturer view '+(index+1)}));
  }catch{return result([],'unavailable','The manufacturer page could not be read. Your stock and product details are safe.');}
 }else candidates=resolved?.variant.images||discovered!.images;
 const images=(await storeTrustedImages(candidates,'manufacturer',page,model,color)).map(i=>({...i,matchType:resolved?.matchType||(requestedColor(name)?'exact-color':'model-reference') as ProductImage['matchType'],requestedColor:requestedColor(name)||undefined}));
 if(!images.length)return result([],'unavailable','No full-size manufacturer photos passed the download and quality checks. Upload store photos or retry later.');
 await database().prepare('INSERT INTO image_cache (query,images,state,updated_at) VALUES (?,?,?,?) ON CONFLICT(query) DO UPDATE SET images=excluded.images,state=excluded.state,updated_at=excluded.updated_at').bind(cacheKey,JSON.stringify(images),'matched',new Date().toISOString()).run();
  return result(images,'matched',galleryMessage(images));
}
