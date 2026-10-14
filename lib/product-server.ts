import {database,canManage,admin} from './server';
import {categories} from './inventory';
import {readImages,safeImageUrl} from './product-identification';
export type ProductRow={id:string;store_id:string;name:string;sku:string;category:string;quantity:number|null;price:number|null;offer:string;brand:string;model:string;images:string;image_state:string;version:number;gtin:string;mpn:string;icecat_id:string;photo_backup:string};
export async function ownedProduct(req:Request,id:string){const product=await database().prepare('SELECT * FROM products WHERE id=?').bind(id).first<ProductRow>();if(!product)throw new Error('Product not found.');if(!await canManage(req,product.store_id)&&!await admin(req))throw new Error('Store access is required.');return product;}
export function productResponse(p:ProductRow){const {photo_backup,...safe}=p;return {...safe,images:readImages(p.images),has_photo_backup:readImages(photo_backup).length>0};}
export function validateProduct(p:Record<string,unknown>){
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>300)throw new Error('Enter a product name up to 300 characters.');
 if(typeof p.sku!=='string'||p.sku.length>200||typeof p.offer!=='string'||p.offer.length>1000)throw new Error('Check the SKU and offer.');
 if(!categories.includes(String(p.category)))throw new Error('Choose a valid category.');
 if(p.quantity!==null&&(!Number.isSafeInteger(p.quantity)||Number(p.quantity)<0||Number(p.quantity)>100000000))throw new Error('Stock must be a whole, non-negative quantity.');
 if(p.price!==null&&(typeof p.price!=='number'||!Number.isFinite(p.price)||p.price<0||p.price>100000000))throw new Error('Enter a valid price.');
}
export function validateImages(value:unknown,existing:string){if(!Array.isArray(value)||value.length>3)throw new Error('Choose up to three photos.');const old=readImages(existing);const seen=new Set<string>();const ids=new Set<string>();return value.map(img=>{if(!img||typeof img!=='object'||typeof img.url!=='string'||typeof img.id!=='string')throw new Error('Invalid photo.');if(ids.has(img.id)||seen.has(img.url))throw new Error('Use distinct product photos.');ids.add(img.id);seen.add(img.url);const uploaded=old.find(p=>p.id===img.id&&(p.origin==='upload'||p.origin==='icecat')&&p.url===img.url);if((img.origin==='upload'||img.origin==='icecat')){if(!uploaded)throw new Error('Upload photos before saving.');return uploaded;}if(!safeImageUrl(img.url))throw new Error('Use distinct, public HTTPS photo links.');seen.add(img.url);return {id:img.id.slice(0,60),url:img.url,sourceUrl:typeof img.sourceUrl==='string'&&safeImageUrl(img.sourceUrl)?img.sourceUrl:undefined,label:String(img.label||'Product photo').slice(0,80),origin:img.origin==='web'?'web':'manual'};});}

