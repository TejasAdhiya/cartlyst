import {env} from 'cloudflare:workers';
import {database} from './server';
import {identifyProduct,photoIdentifiers,type PhotoIdentifiers,type ProductImage} from './product-identification';

import {catalogTitleMatches,requestedColor} from './catalog-matching';
import {storeTrustedImages} from './image-storage';
type IcecatData={GeneralInfo?:{IcecatId:number;Title:string;Brand:string;ProductName:string;BrandPartCode?:string;GTIN?:string[]};Image?:{HighPic?:string};Gallery?:{Pic?:string;No?:number;Type?:string;IsMain?:string;PicWidth?:string;PicHeight?:string}[]};
export async function lookupIcecatImages(name:string,brand:string,identifiers:PhotoIdentifiers,refresh=false){
 const identity=identifyProduct(name),ids=photoIdentifiers(identifiers),secrets=env as unknown as Record<string,string>;
 const api=secrets.ICECAT_API_TOKEN||process.env.ICECAT_API_TOKEN,content=secrets.ICECAT_CONTENT_TOKEN||process.env.ICECAT_CONTENT_TOKEN;
 const result=(images:ProductImage[],message:string)=>({images,identity,state:images.length?'suggested':'needs_photos',message});
 if(!api||!content)return result([],'Open Icecat is not configured on this server.');
 if(!ids.icecat_id&&!ids.gtin&&!(ids.mpn&&brand))return result([],'Add a barcode, or brand + manufacturer part number, or an Icecat ID for an exact match. Your existing gallery is unchanged.');
 const cacheKey='icecat-quality-v4:'+JSON.stringify([name,brand,ids]);
 const cached=await database().prepare('SELECT images,updated_at FROM image_cache WHERE query=?').bind(cacheKey).first<{images:string;updated_at:string}>();
 if(!refresh&&cached&&Date.now()-Date.parse(cached.updated_at)<7*86400000)return result(JSON.parse(cached.images),'Open Icecat catalog photos loaded. Review the colour and views.');
 const url=new URL('https://live.icecat.biz/api');url.searchParams.set('lang','EN');url.searchParams.set('content','generalinfo,image,gallery');
 if(ids.icecat_id)url.searchParams.set('icecat_id',ids.icecat_id);else if(ids.mpn&&brand){url.searchParams.set('Brand',brand);url.searchParams.set('ProductCode',ids.mpn);}else url.searchParams.set('GTIN',ids.gtin);
 let data:IcecatData;
 try{const response=await fetch(url,{headers:{'api-token':api,'content-token':content},signal:AbortSignal.timeout(7000)});if(!response.ok)return result([],response.status===401||response.status===403?'Icecat denied access. Check the account subscription and credentials.':'No accessible Icecat record for this identifier. Brand restrictions or missing catalog coverage may apply. Your existing gallery is unchanged.');const json=await response.json() as {data?:IcecatData};if(!json.data?.GeneralInfo)return result([],'No catalog record returned. Your existing gallery is unchanged.');data=json.data;}catch{return result([],'Icecat could not respond in time. Try again; your existing gallery is unchanged.');}
 const info=data.GeneralInfo!;
 const normalizedGtin=(v:string)=>v.replace(/^0+/,'');
 if(ids.icecat_id&&String(info.IcecatId)!==ids.icecat_id||ids.mpn&&String(info.BrandPartCode||'').toLowerCase()!==ids.mpn.toLowerCase()||ids.gtin&&!info.GTIN?.some(v=>normalizedGtin(String(v))===normalizedGtin(ids.gtin)))return result([],'The catalog identifiers disagree. Check the barcode, manufacturer part number and Icecat ID. No replacement photos were selected.');
 const color=requestedColor(name),capacities=[...name.matchAll(/\b(\d+)\s*(gb|tb)\b/gi)].map(m=>m[1]+m[2].toLowerCase());if(color&&requestedColor(info.Title)!==color||capacities.some(c=>!info.Title.toLowerCase().replace(/\s/g,'').includes(c)))return result([],'The catalog colour or storage does not match the product name. No replacement photos were selected.');
 if(brand&&String(info.Brand).toLowerCase()!==brand.toLowerCase()||!catalogTitleMatches(info.Title,name))return result([],'Icecat returned a different brand or phone variant. Photos were rejected; check the identifier.');
 const gallery=(data.Gallery||[]).filter(i=>/^(ProductImage|ProductDetailImage|Packshot)/i.test(i.Type||'')&&(!/\bTV\b/.test(info.Title)||Number(i.PicWidth)/Number(i.PicHeight)>=0.5)).sort((a,b)=>Number(b.IsMain==='Y')-Number(a.IsMain==='Y')+(Number(a.IsMain==='Y')===Number(b.IsMain==='Y')?(a.No||0)-(b.No||0):0));
 const candidates=gallery.map(i=>i.Pic).filter((v):v is string=>!!v);
 const images=(await storeTrustedImages([...new Set(candidates)].slice(0,6).map((url,index)=>({url,label:'Catalog view '+(index+1)})),'icecat','https://icecat.biz/en/p/'+info.IcecatId+'.html',info.ProductName||info.Title,requestedColor(info.Title))).map(i=>({...i,matchType:'identifier' as const,requestedColor:color||undefined}));
 if(images.length)await database().prepare('INSERT INTO image_cache (query,images,state,updated_at) VALUES (?,?,?,?) ON CONFLICT(query) DO UPDATE SET images=excluded.images,state=excluded.state,updated_at=excluded.updated_at').bind(cacheKey,JSON.stringify(images),'suggested',new Date().toISOString()).run();
 return result(images,images.length?'Matched '+info.Title.slice(0,180)+'. Review the colour and views.':'The catalog record has no downloadable gallery. Your existing photos are unchanged.');
}
