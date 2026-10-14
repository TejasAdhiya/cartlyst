import {database,bucket,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse} from '@/lib/product-server';
import {readImages,type ProductImage} from '@/lib/product-identification';
export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){let key:string|undefined;try{sameOrigin(req);const {id}=await params,p=await ownedProduct(req,id),form=await req.formData(),file=form.get('file'),slot=Number(form.get('slot'));if(!Number.isInteger(slot)||slot<0||slot>2)throw new Error('Choose a photo slot.');if(!(file instanceof File)||!file.size||file.size>3*1024*1024)throw new Error('Choose a JPG, PNG or WebP photo up to 3 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71,jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';if(!png&&!jpeg&&!webp)throw new Error('Only actual JPG, PNG and WebP images are supported.');
 const imageId=crypto.randomUUID();key='product-photos/'+id+'/'+imageId;await bucket().put(key,bytes,{httpMetadata:{contentType:png?'image/png':jpeg?'image/jpeg':'image/webp'}});
 const images=readImages(p.images),image:ProductImage={id:imageId,url:'/api/product-media?product='+id+'&image='+imageId,label:'Product photo '+(slot+1),origin:'upload',objectKey:key};if(slot<images.length)images[slot]=image;else images.push(image);
 const result=await database().prepare('UPDATE products SET images=?,image_state=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(images),images.length>=2?'confirmed':'needs_photos',id,p.version).run();if(!result.meta.changes)throw new Error('Product changed during the upload. Please try again.');
 return Response.json({product:productResponse(await ownedProduct(req,id))});
}catch(e){if(key)await bucket().delete(key).catch(()=>{});return failure(e);}}
