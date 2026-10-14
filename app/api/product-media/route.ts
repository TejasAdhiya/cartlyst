import {bucket,failure} from '@/lib/server';
import {ownedProduct} from '@/lib/product-server';
import {readImages} from '@/lib/product-identification';
export async function GET(req:Request){try{const url=new URL(req.url),p=await ownedProduct(req,url.searchParams.get('product')||''),image=readImages(p.images).find(i=>i.id===url.searchParams.get('image')&&(i.origin==='upload'||i.origin==='icecat'));if(!image?.objectKey)return new Response('Photo not found',{status:404});const object=await bucket().get(image.objectKey);if(!object)return new Response('Photo not found',{status:404});return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType||'image/webp','Cache-Control':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});}catch(e){return failure(e);}}
