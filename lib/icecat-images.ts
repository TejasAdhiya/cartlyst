import {env} from 'cloudflare:workers';
import {bucket,database} from './server';
import {compatibleModel,identifyProduct,photoIdentifiers,type PhotoIdentifiers,type ProductImage} from './product-identification';

type IcecatData={GeneralInfo?:{IcecatId:number;Title:string;Brand:string;ProductName:string};Image?:{HighPic?:string};Gallery?:{Pic?:string;No?:number;Type?:string}[]};
export async function lookupIcecatImages(name:string,brand:string,identifiers:PhotoIdentifiers,refresh=false){
 const identity=identifyProduct(name),ids=photoIdentifiers(identifiers),secrets=env as unknown as Record<string,string>;
 const api=secrets.ICECAT_API_TOKEN||process.env.ICECAT_API_TOKEN,content=secrets.ICECAT_CONTENT_TOKEN||process.env.ICECAT_CONTENT_TOKEN;
 const result=(images:ProductImage[],message:string)=>({images,identity,state:images.length?'suggested':'needs_photos',message});
 if(!api||!content)return result([],'Open Icecat is not configured on this server.');
 if(!ids.icecat_id&&!ids.gtin&&!(ids.mpn&&brand))return result([],'Add a barcode, or brand + manufacturer part number, or an Icecat ID for an exact match. Your existing gallery is unchanged.');
 const cacheKey='icecat-v1:'+JSON.stringify([name,brand,ids]);
 const cached=await database().prepare('SELECT images,updated_at FROM image_cache WHERE query=?').bind(cacheKey).first<{images:string;updated_at:string}>();
 if(!refresh&&cached&&Date.now()-Date.parse(cached.updated_at)<7*86400000)return result(JSON.parse(cached.images),'Open Icecat catalog photos loaded. Review the colour and views.');
 const url=new URL('https://live.icecat.biz/api');url.searchParams.set('lang','EN');url.searchParams.set('content','generalinfo,image,gallery');
 if(ids.icecat_id)url.searchParams.set('icecat_id',ids.icecat_id);else if(ids.mpn&&brand){url.searchParams.set('Brand',brand);url.searchParams.set('ProductCode',ids.mpn);}else url.searchParams.set('GTIN',ids.gtin);
 let data:IcecatData;
 try{const response=await fetch(url,{headers:{'api-token':api,'content-token':content},signal:AbortSignal.timeout(7000)});if(!response.ok)return result([],response.status===401||response.status===403?'Icecat denied access. Check the account subscription and credentials.':'No accessible Icecat record for this identifier. Brand restrictions or missing catalog coverage may apply. Your existing gallery is unchanged.');const json=await response.json() as {data?:IcecatData};if(!json.data?.GeneralInfo)return result([],'No catalog record returned. Your existing gallery is unchanged.');data=json.data;}catch{return result([],'Icecat could not respond in time. Try again; your existing gallery is unchanged.');}
 const info=data.GeneralInfo!;
 const compact=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
 if(brand&&String(info.Brand).toLowerCase()!==brand.toLowerCase()||!compatibleModel(info.Title,name)||!compact(info.Title).includes(compact(identity.model)))return result([],'Icecat returned a different brand or phone variant. Photos were rejected; check the identifier.');
 const candidates=[data.Image?.HighPic,...(data.Gallery||[]).sort((a,b)=>(a.No||0)-(b.No||0)).map(i=>i.Pic)].filter((v):v is string=>!!v);
 const urls=[...new Set(candidates)].slice(0,3);
 // Download token-bearing links on the server. Only our own protected media URLs reach clients.
 const images=(await Promise.all(urls.map(async (link,index)=>{try{const source=new URL(link);if(source.protocol!=='https:'||!['images.icecat.biz','objects.icecat.biz'].includes(source.hostname)||source.username||source.password||source.port)return null;const r=await fetch(link,{redirect:'manual',signal:AbortSignal.timeout(7000)});const type=r.headers.get('content-type')?.split(';')[0]||'';if(!r.ok||!['image/jpeg','image/png','image/webp'].includes(type)||Number(r.headers.get('content-length'))>5*1024*1024)return null;const reader=r.body?.getReader();if(!reader)return null;const chunks:Uint8Array[]=[];let size=0;while(true){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>5*1024*1024){await reader.cancel();return null;}chunks.push(next.value);}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}const id=crypto.randomUUID(),objectKey='icecat/'+info.IcecatId+'/'+id;await bucket().put(objectKey,bytes,{httpMetadata:{contentType:type}});return {id,url:'',objectKey,sourceUrl:'https://icecat.biz/en/p/'+info.IcecatId+'.html',label:'Icecat catalog photo '+(index+1),origin:'icecat'} as ProductImage;}catch{return null;}}))).filter((i):i is ProductImage=>i!==null);
 if(images.length)await database().prepare('INSERT INTO image_cache (query,images,state,updated_at) VALUES (?,?,?,?) ON CONFLICT(query) DO UPDATE SET images=excluded.images,state=excluded.state,updated_at=excluded.updated_at').bind(cacheKey,JSON.stringify(images),'suggested',new Date().toISOString()).run();
 return result(images,images.length?'Matched '+info.Title.slice(0,180)+'. Review the colour and views.':'The catalog record has no downloadable gallery. Your existing photos are unchanged.');
}
