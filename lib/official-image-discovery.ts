import {catalogKey,extractProductRecords,normalizeColor,productPhotoContext,requestedColor} from './catalog-matching.ts';
import {compatibleModel,identifyProduct,safeImageUrl} from './product-identification.ts';

// Search discovers pages, never grants trust to a search result or its thumbnail.
export const officialSites:Record<string,string[]>={
 Apple:['www.apple.com','support.apple.com'],Samsung:['www.samsung.com'],Sony:['www.sony.co.in','www.sony.com'],
 LG:['www.lg.com'],Dell:['www.dell.com'],Lenovo:['www.lenovo.com'],ASUS:['www.asus.com'],HP:['www.hp.com'],
 JBL:['www.jbl.com','in.jbl.com'],Logitech:['www.logitech.com'],Google:['store.google.com'],
 OnePlus:['www.oneplus.in','www.oneplus.com'],Bose:['www.bose.com'],Belkin:['www.belkin.com'],
};
export const officialImageHosts=[
 'store.storeimages.cdn-apple.com','www.apple.com','cdsassets.apple.com','images.samsung.com','sony.scene7.com',
 'lh3.googleusercontent.com','resource.logitech.com','image01.oneplus.net','image01-in.oneplus.net',
 'www.oneplus.com','www.oneplus.in','www.jbl.com','in.jbl.com','assets.bosecreative.com','www.bose.com','www.belkin.com',
 'media.us.lg.com','www.lg.com','i.dell.com','p1-ofp.static.pub','p2-ofp.static.pub','p3-ofp.static.pub',
 'dlcdnwebimgs.asus.com','ssl-product-images.www8-hp.com',
];
const decode=(value:string)=>value.replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&#x27;/gi,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
function attributes(tag:string){return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)].map(m=>[m[1].toLowerCase(),decode(m[3])])) as Record<string,string>;}
export function trustedOfficialPage(value:string,brand:string){
 if(!safeImageUrl(value))return false;
 const url=new URL(value);return !!officialSites[brand]?.includes(url.hostname)&&url.pathname!=='/';
}
function trustedOfficialImage(value:string){return safeImageUrl(value)&&officialImageHosts.includes(new URL(value).hostname);}

/** An exact model token is required; a screen size, wattage or product family is not a model. */
export function hasDiscoverableModel(name:string){
 if(!officialSites[identifyProduct(name).brand]||productPhotoContext(name).colorConflict)return false;
 return /\b(?:iphone\s*\d+\s*(?:pro\s*max|pro|plus|mini|e)?|galaxy\s*(?:s\d+|watch\s*\d+)|pixel\s*\d+|oneplus\s*\d+|(?:flip|charge)\s*\d+|mx\s*master\s*\d+s?|watch\s*series\s*\d+)\b/i.test(name)
  ||/\b(?:[a-z]{1,5}-\d{2,}[a-z0-9-]+|[a-z]{2,6}\d{2,}[a-z][a-z0-9]{2,})\b/i.test(name);
}
function modelKey(value:string,brand:string){
 return catalogKey(value.replace(new RegExp('^'+brand+'\\s+','i'),'').replace(/\b(?:wireless mouse|wireless headphones|bluetooth speaker|portable speaker|over[ -]ear headphones)\b/gi,''));
}
export function exactOfficialModel(title:string,name:string){
 const brand=identifyProduct(name).brand,target=modelKey(name,brand);
 return target.length>=5&&modelKey(title,brand)===target;
}
type Candidate={url:string;label:string;description?:string};
export type DiscoveredGallery={page:string;model:string;color:string;images:Candidate[]};

/** Only the exact Product record on an exact-model official page can supply photos.
 * Recommendations, reviews, generic OpenGraph logos and sibling variants are ignored.
 */
export function extractOfficialGallery(html:string,page:string,name:string):DiscoveredGallery|null{
 const brand=identifyProduct(name).brand;
 if(!trustedOfficialPage(page,brand)||!hasDiscoverableModel(name))return null;
 const title=decode(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'').replace(/<[^>]*>/g,'').trim();
 const heading=decode(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'').replace(/<[^>]*>/g,' ').trim();
 const pageTitle=title.split(/\s+[–—-]\s+|\|/)[0].replace(/^buy\s+/i,'').replace(/\s+(?:online|specs)$/i,'').trim();
 if(!exactOfficialModel(pageTitle,name)&&!exactOfficialModel(heading,name))return null;
 const wanted=requestedColor(name),records:Record<string,unknown>[]=[];
 for(const record of extractProductRecords(html)){
  if(typeof record.name!=='string'||!exactOfficialModel(record.name,name))continue;
  const recordBrand=typeof record.brand==='string'?record.brand:record.brand&&typeof record.brand==='object'?String((record.brand as Record<string,unknown>).name||''):'';
  if(recordBrand&&recordBrand.toLowerCase()!==brand.toLowerCase())continue;
  // Some manufacturers publish explicit ProductModel color variants inside model.
  const variants=Array.isArray(record.model)?record.model:record.model?[record.model]:[];
  for(const variant of variants)if(variant&&typeof variant==='object'){
   const item=variant as Record<string,unknown>;
   if(typeof item.name==='string'&&exactOfficialModel(item.name,name))records.push(item);
  }
  records.push(record);
 }
 const record=records.find(r=>!wanted||normalizeColor(String(r.color||requestedColor(String(r.name))))===wanted);
 if(!record)return null;
 const values=Array.isArray(record.image)?record.image:[record.image],seen=new Set<string>(),images:Candidate[]=[];
 for(const value of values){
  const raw=typeof value==='string'?value:value&&typeof value==='object'?String((value as Record<string,unknown>).url||(value as Record<string,unknown>).contentUrl||''):'';
  try{
   const url=new URL(decode(raw),page).href;
   if(!raw||!trustedOfficialImage(url)||!compatibleModel(url,name)||seen.has(url)||/\b(?:logo|icon|placeholder|badge|swatch)\b/i.test(new URL(url).pathname))continue;
   seen.add(url);images.push({url,label:'Official product view '+(images.length+1),description:'Exact product record: '+String(record.name)});
  }catch{}
  if(images.length>=6)break;
 }
 return images.length?{page,model:identifyProduct(name).model,color:String(record.color||requestedColor(String(record.name))||'Manufacturer reference'),images}:null;
}

export function officialSearchPages(html:string,brand:string){
 const pages:string[]=[];
 for(const tag of html.matchAll(/<a\b[^>]*>/gi)){
  const href=attributes(tag[0]).href;if(!href)continue;
  try{
   let url=new URL(href,'https://www.bing.com');
   if(url.hostname==='www.bing.com'&&url.pathname==='/ck/a'){
    const encoded=url.searchParams.get('u');if(!encoded?.startsWith('a1'))continue;
    url=new URL(atob(encoded.slice(2).replace(/-/g,'+').replace(/_/g,'/')));
   }
   url.hash='';
   if(trustedOfficialPage(url.href,brand)&&!pages.includes(url.href))pages.push(url.href);
  }catch{}
 }
 return pages.slice(0,3);
}

async function boundedHtml(address:string,allowed:(url:string)=>boolean,fetcher:typeof fetch){
 for(let redirect=0;redirect<3;redirect++){
  if(!allowed(address))return null;
  const response=await fetcher(address,{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html','User-Agent':'Cartlyst-ExactProductPhotos/1.0'}});
  if(response.status>=300&&response.status<400){
   const location=response.headers.get('location');if(!location)return null;
   address=new URL(location,address).href;continue;
  }
  if(!response.ok||!/text\/html|application\/xhtml\+xml/i.test(response.headers.get('content-type')||'')||Number(response.headers.get('content-length'))>2000000)return null;
  const reader=response.body?.getReader();if(!reader)return null;
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>2000000){await reader.cancel();return null;}chunks.push(item.value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  return {html:new TextDecoder().decode(bytes),url:address};
 }
 return null;
}

/** No API key or retailer image links are needed. Only official pages and their
 * exact Product records are considered; failure is deliberately an empty match.
 */
export async function discoverOfficialGallery(name:string,fetcher:typeof fetch=fetch):Promise<DiscoveredGallery|null>{
 if(!hasDiscoverableModel(name))return null;
 const identity=identifyProduct(name),sites=officialSites[identity.brand];
 const query='('+sites.map(host=>'site:'+host).join(' OR ')+') "'+identity.query.replace(/"/g,'')+'"';
 try{
  const search=await boundedHtml('https://www.bing.com/search?q='+encodeURIComponent(query),value=>new URL(value).origin==='https://www.bing.com',fetcher);
  if(!search)return null;
  const pages=officialSearchPages(search.html,identity.brand);
  const galleries=await Promise.all(pages.map(async page=>{
   try{const response=await boundedHtml(page,value=>trustedOfficialPage(value,identity.brand),fetcher);return response?extractOfficialGallery(response.html,response.url,name):null;}catch{return null;}
  }));
  return galleries.find(Boolean)||null;
 }catch{return null;}
}
