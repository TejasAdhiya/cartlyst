import {database,sameOrigin,failure} from '@/lib/server';
import {ownedProduct,productResponse,validateProduct,validateImages} from '@/lib/product-server';
import {identifyProduct,photoIdentifiers} from '@/lib/product-identification';

export async function PATCH(req:Request,{params}:{params:Promise<{id:string}>}){try{
 sameOrigin(req);const {id}=await params;
 const old=await ownedProduct(req,id),body=await req.json() as Record<string,unknown>;
 validateProduct(body);
 if(!Number.isSafeInteger(body.version))throw new Error('Reload the product before saving.');
 if(body.version!==old.version)return Response.json({error:'This product changed while you were editing. Reload its latest details and try again.'},{status:409});
 if(body.brand!==undefined&&(typeof body.brand!=='string'||body.brand.length>100)||body.model!==undefined&&(typeof body.model!=='string'||body.model.length>300))throw new Error('Check the brand and model.');
 const ids=photoIdentifiers({gtin:(body.gtin??old.gtin) as string,mpn:(body.mpn??old.mpn) as string,icecat_id:(body.icecat_id??old.icecat_id) as string});
 const identityChanged=String(body.name).trim()!==old.name||String(body.sku).trim()!==old.sku||String(body.model??old.model)!==old.model||String(body.brand??old.brand)!==old.brand||ids.gtin!==old.gtin||ids.mpn!==old.mpn||ids.icecat_id!==old.icecat_id;
 const submitted=validateImages(body.images,old.images);
 const images=identityChanged?submitted.filter(i=>i.origin==='upload'||i.origin==='manual'):submitted;
 const identity=identifyProduct(String(body.name));
 const state=images.length?(images.some(i=>i.origin==='upload'||i.origin==='manual')?'store_photos':'matched'):'needs_photos';
 const result=await database().prepare('UPDATE products SET photo_revision=?,photo_message=?,photo_backup=?,gtin=?,mpn=?,icecat_id=?,name=?,sku=?,category=?,quantity=?,price=?,offer=?,brand=?,model=?,images=?,image_state=?,version=version+1 WHERE id=? AND version=?')
  .bind(identityChanged?0:old.photo_revision,identityChanged?'Product identity/SKU changed. Resolve the matching gallery again.':old.photo_message,identityChanged?old.images:old.photo_backup,
   ids.gtin,ids.mpn,ids.icecat_id,String(body.name).trim(),body.sku,body.category,body.quantity,body.price,body.offer,
   typeof body.brand==='string'?body.brand.trim():identity.brand,typeof body.model==='string'?body.model.trim():identity.model,
   JSON.stringify(images),state,id,body.version).run();
 if(!result.meta.changes)return Response.json({error:'This product changed while you were editing. Reload its latest details and try again.'},{status:409});
 await database().prepare('UPDATE stores SET updated_at=? WHERE id=?').bind(new Date().toISOString(),old.store_id).run();
 return Response.json({product:productResponse(await ownedProduct(req,id))});
}catch(e){return failure(e);}}
