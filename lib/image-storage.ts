import {bucket} from './server';
import {imageDetails,acceptableImage} from './image-quality';
import type {ProductImage} from './product-identification';
export const imageHosts=['images.icecat.biz','objects.icecat.biz','store.storeimages.cdn-apple.com','www.apple.com','cdsassets.apple.com','images.samsung.com','sony.scene7.com','lh3.googleusercontent.com','resource.logitech.com','image01.oneplus.net','www.oneplus.com','www.jbl.com','in.jbl.com'];
export function trustedImageAddress(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&imageHosts.includes(u.hostname);}catch{return false;}}
export type SourceImage={url:string;label:string;description?:string};
export async function storeTrustedImages(candidates:SourceImage[],origin:'manufacturer'|'icecat',sourceUrl:string,model:string,color=''){
 const images:ProductImage[]=[],seen=new Set<string>();
 for(let start=0;start<candidates.length&&images.length<3;start+=3){const batch=await Promise.all(candidates.slice(start,start+3).map(async candidate=>{try{
  let address=candidate.url,response:Response|undefined;
  for(let attempt=0;attempt<3;attempt++){if(!trustedImageAddress(address))return null;response=await fetch(address,{headers:{'User-Agent':'Cartlyst-ProductMedia/2.0','Accept':'image/png,image/jpeg,image/webp'},redirect:'manual',signal:AbortSignal.timeout(8000)});if(response.status>=300&&response.status<400){const next=response.headers.get('location');if(!next)return null;address=new URL(next,address).href;continue;}break;}
  if(!response?.ok||Number(response.headers.get('content-length'))>5*1024*1024)return null;
  const reader=response.body?.getReader();if(!reader)return null;let size=0;const chunks:Uint8Array[]=[];
  while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>5*1024*1024){await reader.cancel();return null;}chunks.push(item.value);}
  const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
  const details=imageDetails(bytes);if(!acceptableImage(details)||!details)return null;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(b=>b.toString(16).padStart(2,'0')).join(''),objectKey='catalog-media/'+digest;
  if(!await bucket().head(objectKey))await bucket().put(objectKey,bytes,{httpMetadata:{contentType:details.type}});
  return {id:digest.slice(0,40),url:'',origin,objectKey,sourceUrl,label:candidate.label,description:candidate.description,matchedModel:model,color,width:details.width,height:details.height} as ProductImage;
 }catch{return null;}}));for(const image of batch){if(image&&!seen.has(image.id)&&images.length<3){images.push(image);seen.add(image.id);}}}
 return images;
}
