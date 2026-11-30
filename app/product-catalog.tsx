'use client';

import {useState} from 'react';
import {Camera,Check,Gamepad2,Headphones,Laptop,Minus,Monitor,Package,Pencil,Plus,Printer,Refrigerator,Router,Smartphone,Watch} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select';
import {toast} from 'sonner';
import {categories,type Product} from '@/lib/inventory';
import {identifyProduct} from '@/lib/product-identification';

export type SavedProduct=Product&{id:string;store_id:string;brand:string;model:string;images?:unknown[];image_state?:string;version:number;photo_revision?:number;photo_message?:string;legacy_image_count?:number;has_photo_backup?:boolean};
type ResponseData={product?:SavedProduct;products?:SavedProduct[];error?:string};
async function request(url:string,options?:RequestInit){const response=await fetch(url,options);const data=await response.json() as ResponseData;if(!response.ok)throw new Error(data.error||'Unable to save this change.');return data;}
const money=(amount:number|null)=>amount===null?'Price not set':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(amount);

function CategoryIcon({category}:{category:string}){
 const Icon=category==='Phones'||category==='Tablets'?Smartphone:category==='Laptops'?Laptop:category==='TVs & Displays'?Monitor:category==='Audio'?Headphones:category==='Cameras & Imaging'?Camera:category==='Gaming'?Gamepad2:category==='Wearables'?Watch:category==='Networking'?Router:category==='Printers & Scanners'?Printer:category==='Appliances'?Refrigerator:Package;
 return <Icon size={24} strokeWidth={1.6}/>;
}

export default function ProductCatalog({products,visible,canEdit,onProducts,onChanged}:{products:SavedProduct[];visible:SavedProduct[];canEdit:boolean;onProducts:(p:SavedProduct[])=>void;onChanged:()=>Promise<void>}){
 const [editing,setEditing]=useState<SavedProduct|null>(null),[busy,setBusy]=useState<Record<string,boolean>>({});
 async function stock(product:SavedProduct,delta:number){
  setBusy(state=>({...state,[product.id]:true}));
  try{const result=await request('/api/products/'+product.id+'/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({delta,actionId:crypto.randomUUID()})});if(!result.product)throw new Error('The updated product could not be loaded.');onProducts([result.product]);await onChanged();toast.success(delta<0?'Sale recorded. Stock updated.':'Stock added.');}
  catch(error){toast.error((error as Error).message);}
  finally{setBusy(state=>({...state,[product.id]:false}));}
 }
 const editingProduct=editing?products.find(product=>product.id===editing.id)||editing:null;
 return <>
  <div className="catalog-summary"><span>{visible.length} {visible.length===1?'product':'products'} in this view</span></div>
  <div className="product-grid">{visible.map(product=>{
   const identity=identifyProduct(product.name),brand=product.brand||identity.brand;
   return <article className="product-card" key={product.id}>
    <button className="product-type-panel" onClick={()=>setEditing(product)} aria-label={'Edit '+product.name}><CategoryIcon category={product.category}/><span>{product.category}</span></button>
    <div className="product-card-body">
     <div className="product-meta"><span>{brand||'Brand not identified'}</span><span className="badge neutral">{product.category}</span></div>
     <button className="product-name-button" onClick={()=>setEditing(product)}><h3>{product.name}</h3></button>
     <small className="product-sku">SKU: {product.sku||'Not provided'}</small>
     <div className="product-price">{money(product.price)}</div>
     <div className="product-offer">{product.offer||'No offer listed'}</div>
     <div className="product-card-stock"><div><small>Available stock</small><span className={product.quantity===0?'stock-empty':product.quantity!==null&&product.quantity<=5?'stock-low':''}>{product.quantity===null?'Unknown':product.quantity.toLocaleString('en-IN')}<small>{product.quantity!==null?' units':''}</small></span></div>
      {canEdit&&<div className="stock-buttons"><button aria-label={'Record one sale of '+product.name} title="Sold one" disabled={busy[product.id]||product.quantity===null||product.quantity===0} onClick={()=>stock(product,-1)}><Minus size={16}/></button><button aria-label={'Add one unit of '+product.name} title="Add stock" disabled={busy[product.id]||product.quantity===null} onClick={()=>stock(product,1)}><Plus size={16}/></button></div>}
     </div>
     <button className="product-edit-button" onClick={()=>setEditing(product)}><Pencil size={14}/>{canEdit?'Edit product':'View product'}</button>
    </div>
   </article>;
  })}</div>
  <Dialog open={!!editingProduct} onOpenChange={open=>{if(!open)setEditing(null);}}><DialogContent className="product-editor">{editingProduct&&<ProductEditor key={editingProduct.id} product={editingProduct} canEdit={canEdit} onProduct={product=>{onProducts([product]);setEditing(product);}} onSaved={async()=>{setEditing(null);await onChanged();}}/>}</DialogContent></Dialog>
 </>;
}

function ProductEditor({product,canEdit,onProduct,onSaved}:{product:SavedProduct;canEdit:boolean;onProduct:(product:SavedProduct)=>void;onSaved:()=>Promise<void>}){
 const [draft,setDraft]=useState<SavedProduct>(()=>({...product})),[busy,setBusy]=useState(false),[error,setError]=useState(''),[adjustment,setAdjustment]=useState('1');
 const identity=identifyProduct(draft.name);
 function update<K extends keyof SavedProduct>(field:K,value:SavedProduct[K]){setDraft(current=>({...current,[field]:value}));}
 async function save(event:React.FormEvent){
  event.preventDefault();setBusy(true);setError('');
  try{const result=await request('/api/products/'+product.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:draft.name,sku:draft.sku,category:draft.category,quantity:draft.quantity,price:draft.price,offer:draft.offer,brand:draft.brand,model:draft.model,gtin:draft.gtin||'',mpn:draft.mpn||'',icecat_id:draft.icecat_id||'',version:draft.version})});if(!result.product)throw new Error('The updated product could not be loaded.');onProduct(result.product);await onSaved();toast.success('Product details and stock saved.');}
  catch(caught){setError((caught as Error).message);}
  finally{setBusy(false);}
 }
 const step=Number(adjustment),validStep=Number.isSafeInteger(step)&&step>0;
 return <>
  <div className="product-editor-heading"><span className="editor-kicker">PRODUCT DETAILS</span><DialogTitle>{product.name}</DialogTitle><DialogDescription>Manage category, price, offer and available stock.</DialogDescription></div>
  <form onSubmit={save} className="product-edit-layout"><div className="editor-fields">
   <fieldset disabled={!canEdit||busy}>
    <label>Product name<input value={draft.name} required maxLength={300} onChange={event=>{const name=event.target.value;const detected=identifyProduct(name);setDraft(current=>({...current,name,brand:detected.brand,model:detected.model}));}}/></label>
    <div className="identity-strip"><Package size={16}/><div><strong>{identity.brand||'Brand needs review'}</strong><small>{identity.model||'Edit the brand and model if needed'}</small></div><span>{identity.brand?'Brand detected':'Review name'}</span></div>
    <div className="editor-field-row"><label>Brand<input value={draft.brand} maxLength={100} onChange={event=>update('brand',event.target.value)}/></label><label>Model<input value={draft.model} maxLength={300} onChange={event=>update('model',event.target.value)}/></label></div>
    <div className="editor-field-row"><label>SKU / product code<input value={draft.sku} maxLength={200} onChange={event=>update('sku',event.target.value)}/></label><label>Category<Select value={draft.category} onValueChange={value=>update('category',value)} disabled={!canEdit||busy}><SelectTrigger aria-label="Product category"><SelectValue/></SelectTrigger><SelectContent position="popper">{categories.map(category=><SelectItem value={category} key={category}>{category}</SelectItem>)}</SelectContent></Select></label></div>
    <div className="editor-field-row"><label>Price (₹)<input type="number" min="0" step="0.01" value={draft.price??''} placeholder="Not provided" onChange={event=>update('price',event.target.value===''?null:Number(event.target.value))}/></label><label>Available stock<input type="number" min="0" step="1" value={draft.quantity??''} placeholder="Unknown" onChange={event=>update('quantity',event.target.value===''?null:Number(event.target.value))}/></label></div>
    <div className="editor-stock-adjust"><label>Adjust stock by<input type="number" min="1" step="1" value={adjustment} onChange={event=>setAdjustment(event.target.value)}/></label><button type="button" disabled={!validStep||draft.quantity===null||step>draft.quantity} onClick={()=>update('quantity',(draft.quantity||0)-step)}><Minus size={14}/>Sold</button><button type="button" disabled={!validStep||draft.quantity===null||draft.quantity+step>100000000} onClick={()=>update('quantity',(draft.quantity||0)+step)}><Plus size={14}/>Received</button></div>
    <label>Offer / promotion<textarea rows={3} value={draft.offer} maxLength={1000} placeholder="Bank offers, sale prices or store promotions" onChange={event=>update('offer',event.target.value)}/></label>
   </fieldset>
   <div className="editor-save-note"><Check size={17}/><p>Category, price, stock and offers are saved with this product. Use the quick stock buttons for immediate one-unit adjustments.</p></div>
   {error&&<p role="alert" className="form-error">{error}</p>}
   <div className="editor-save-actions"><span>{canEdit?'Changes are saved to this store.':'Read-only product details'}</span>{canEdit&&<button type="submit" className="primary-btn" disabled={busy}>{busy?'Saving…':'Save changes'}</button>}</div>
  </div></form>
 </>;
}
