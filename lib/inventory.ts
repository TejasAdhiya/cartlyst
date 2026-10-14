import * as XLSX from 'xlsx';
export const categories=['Phones','Laptops','Tablets','TVs & Displays','Audio','Appliances','Accessories','Other'];
export type Product={name:string;sku:string;category:string;quantity:number|null;price:number|null;offer:string;gtin?:string;mpn?:string;icecat_id?:string;review?:boolean;issue?:string};
export type Store={id:string;name:string;retailer:string;city:string;address:string;phone:string;created_at:string;updated_at:string;product_count:number;units:number;low_stock:number;can_manage?:boolean};
export const fields=['name','sku','quantity','price','offer','category','gtin','mpn','icecat_id'] as const;
export type Field=typeof fields[number];
export type Mapping=Record<Field,number>;
const aliases:Record<Field,string[]>={
 gtin:['gtin','ean','upc','barcode','ean code','gtin code'],mpn:['mpn','manufacturer part number','part number','brand part code'],icecat_id:['icecat id','icecat product id'],
 name:['product','product name','item','item name','description','model','model name','article','material description','particulars','product description'],
 sku:['sku','item code','product code','code','article code','serial number'],
 quantity:['quantity','qty','stock','stock qty','available','available qty','units','balance','closing stock','on hand','inventory','stock on hand'],
 price:['price','selling price','sale price','mrp','rate','amount','unit price','price inr','offer price'],
 offer:['offer','offers','promotion','discount','deal','sale','remarks','bank offer'],
 category:['category','type','department','group','product category'],
};
const clean=(v:unknown)=>String(v??'').trim();
const header=(v:unknown)=>clean(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function suggestCategory(name:string,hint=''){
 const n=(hint+' '+name).toLowerCase();
 if(/\b(case|cover|charger|cable|adapter|screen protector|power bank|mouse|keyboard|accessories|usb hub)\b/.test(n))return 'Accessories';
 if(/\b(laptop|laptops|notebook|macbook|thinkpad|ideapad|vivobook|chromebook|aspire|pavilion|zenbook|inspiron|latitude|swift|omen)\b/.test(n))return 'Laptops';
 if(/\b(tablet|tablets|ipad|galaxy tab|tab\s?\d|surface pro)\b/.test(n))return 'Tablets';
 if(/\b(iphone|phone|phones|smartphone|mobile|pixel|oneplus|redmi|realme|poco|galaxy [sazfm]\d+)\b/.test(n))return 'Phones';
 if(/\b(tv|television|oled|qled|monitor|display|bravia)\b/.test(n))return 'TVs & Displays';
 if(/\b(audio|headphone|earphone|earbud|airpods|speaker|soundbar|buds|jbl|bose|wh-\d)\b/.test(n))return 'Audio';
 if(/\b(appliance|appliances|refrigerator|fridge|washing|washer|microwave|air conditioner|dishwasher|vacuum|oven|ac|cooler|purifier)\b/.test(n))return 'Appliances';
 return categories.find(c=>c.toLowerCase()===hint.toLowerCase())??'Other';
}
export function detectHeader(rows:unknown[][]){
 let best={row:0,score:0,mapping:Object.fromEntries(fields.map(f=>[f,-1])) as Mapping};
 rows.slice(0,30).forEach((row,idx)=>{
  const mapping=Object.fromEntries(fields.map(f=>[f,row.findIndex(v=>aliases[f].includes(header(v)))])) as Mapping;
  const score=fields.reduce((s,f)=>s+(mapping[f]>=0?(f==='name'?4:1):0),0);
  if(score>best.score)best={row:idx,score,mapping};
 });return best;
}
export function numeric(value:unknown):number|null{
 if(value===undefined||value===null||clean(value)===''||/^(-|n\/a|na)$/i.test(clean(value)))return null;
 if(typeof value==='number')return Number.isFinite(value)?value:NaN;
 const n=clean(value).replace(/₹|INR|Rs\.?|,/gi,'').trim();
 return /^\d+(\.\d+)?$/.test(n)?Number(n):NaN;
}
export function normalizeRows(rows:unknown[][],start:number,mapping:Mapping):Product[]{
 const result:Product[]=[];
 for(const row of rows.slice(start+1)){
 const name=clean(row[mapping.name]);
 if(!name||/^(grand total|sub total|subtotal|total|product name|item name|description)$/i.test(name))continue;
 const qty=numeric(row[mapping.quantity]),price=numeric(row[mapping.price]);
 const category=suggestCategory(name,clean(row[mapping.category]));
 const issue=qty!==null&&(!Number.isFinite(qty)||qty<0||!Number.isInteger(qty))?'Enter a whole, non-negative stock quantity':price!==null&&(!Number.isFinite(price)||price<0)?'Enter a valid price':'';
 result.push({name,sku:clean(row[mapping.sku]),category,quantity:Number.isFinite(qty)?qty:null,price:Number.isFinite(price)?price:null,offer:clean(row[mapping.offer]),gtin:clean(row[mapping.gtin]),mpn:clean(row[mapping.mpn]),icecat_id:clean(row[mapping.icecat_id]),review:category==='Other',issue});
 }return result;
}
export function readSheets(data:ArrayBuffer){
 const book=XLSX.read(data,{type:'array',cellDates:false});
 return book.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name],{header:1,defval:'',blankrows:false})}));
}

