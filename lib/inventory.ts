import {knowledgeFromRow} from './agent-knowledge.ts';
import * as XLSX from 'xlsx';
import {safeImageUrl} from './product-identification.ts';
export const categories=['Phones','Laptops','Tablets','Desktop Computers','TVs & Displays','Audio','Cameras & Imaging','Gaming','Wearables','Networking','Printers & Scanners','Computer Components','Appliances','Accessories','Other'];
export type Product={name:string;sku:string;category:string;quantity:number|null;price:number|null;offer:string;agent_knowledge?:Record<string,string>;gtin?:string;mpn?:string;icecat_id?:string;image_url?:string;image_url_2?:string;image_url_3?:string;review?:boolean;issue?:string};
export type Store={id:string;name:string;retailer:string;city:string;address:string;created_at:string;updated_at:string;product_count:number;units:number;low_stock:number;can_manage?:boolean};
export const imageFields=['image_url','image_url_2','image_url_3'] as const;
export const fields=['name','sku','quantity','price','offer','category','gtin','mpn','icecat_id',...imageFields] as const;
export type Field=typeof fields[number];
export type Mapping=Record<Field,number>;
const aliases:Record<Field,string[]>={
 gtin:['gtin','ean','upc','barcode','ean code','gtin code'],mpn:['mpn','manufacturer part number','part number','brand part code'],icecat_id:['icecat id','icecat product id'],
 name:['product','product name','item','item name','description','model','model name','article','material description','particulars','product description'],
 sku:['sku','sku code','item code','product code','code','article code','serial number'],
 quantity:['quantity','qty','stock','stock qty','stock quantity','available','available qty','units','balance','closing stock','on hand','inventory','stock on hand'],
 price:['price','selling price','sale price','mrp','rate','amount','unit price','price inr','offer price'],
 offer:['offer','offers','offer discount','promotion','discount','deal','sale','remarks','bank offer'],
 category:['category','category hint','type','department','group','product category'],
 image_url:['image url','photo url','product image url','product photo url','image','photo','product image','product photo','image url 1','photo url 1','product image url 1','product photo url 1','image 1 url','photo 1 url'],
 image_url_2:['image url 2','photo url 2','product image url 2','product photo url 2','image 2 url','photo 2 url','image 2','photo 2','product image 2','product photo 2'],
 image_url_3:['image url 3','photo url 3','product image url 3','product photo url 3','image 3 url','photo 3 url','image 3','photo 3','product image 3','product photo 3'],
};
const clean=(v:unknown)=>String(v??'').trim();
const header=(v:unknown)=>clean(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const categoryKey=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const categoryHints:Record<string,string>={
 phones:'Phones',phone:'Phones',mobile:'Phones',mobiles:'Phones','mobile phone':'Phones','mobile phones':'Phones','cell phone':'Phones','cell phones':'Phones',smartphone:'Phones',smartphones:'Phones',handset:'Phones',handsets:'Phones',
 laptops:'Laptops',laptop:'Laptops',notebook:'Laptops',notebooks:'Laptops',
 desktop:'Desktop Computers',desktops:'Desktop Computers','desktop pc':'Desktop Computers','desktop computer':'Desktop Computers','all in one pc':'Desktop Computers','all in one computer':'Desktop Computers',
 tablets:'Tablets',tablet:'Tablets',tabs:'Tablets','e reader':'Tablets','e readers':'Tablets',ereader:'Tablets',
 'tv':'TVs & Displays','tvs':'TVs & Displays',television:'TVs & Displays',televisions:'TVs & Displays',display:'TVs & Displays',displays:'TVs & Displays',monitor:'TVs & Displays',monitors:'TVs & Displays',projector:'TVs & Displays',projectors:'TVs & Displays',
 audio:'Audio',headphones:'Audio',earphones:'Audio',speakers:'Audio',sound:'Audio',
 cameras:'Cameras & Imaging',camera:'Cameras & Imaging',imaging:'Cameras & Imaging',photography:'Cameras & Imaging',
 gaming:'Gaming',games:'Gaming','game console':'Gaming','game consoles':'Gaming',consoles:'Gaming',
 wearables:'Wearables',wearable:'Wearables',smartwatch:'Wearables',smartwatches:'Wearables','smart watches':'Wearables',watches:'Wearables',
 networking:'Networking',network:'Networking',routers:'Networking',router:'Networking',modems:'Networking',modem:'Networking',
 printers:'Printers & Scanners',printer:'Printers & Scanners',scanners:'Printers & Scanners',scanner:'Printers & Scanners',
 'computer components':'Computer Components',components:'Computer Components','computer parts':'Computer Components','pc components':'Computer Components',
 appliances:'Appliances',appliance:'Appliances','home appliances':'Appliances','kitchen appliances':'Appliances','small appliances':'Appliances',
 accessories:'Accessories',accessory:'Accessories','mobile accessories':'Accessories','computer accessories':'Accessories',
 other:'Other',miscellaneous:'Other',misc:'Other',
};
function phrase(text:string,words:string[]){return words.some(word=>text.includes(' '+categoryKey(word)+' '));}
const categoryHintTerms:Record<string,string[]>={
 Phones:['phone','mobile','smartphone','handset','cell phone'],Laptops:['laptop','notebook computer'],Tablets:['tablet','ipad','e reader'],
 'TVs & Displays':['television','smart tv','monitor','display','projector'],Audio:['audio','headphone','earphone','speaker','soundbar'],
 'Cameras & Imaging':['camera','imaging','photography'],Gaming:['gaming','game console','video game'],Wearables:['wearable','smartwatch','fitness band'],
 Networking:['networking','router','modem','wifi','wi fi','mesh network'], 'Printers & Scanners':['printer','scanner'],
 'Desktop Computers':['desktop computer','desktop pc','all in one pc','mini pc','workstation','computer tower'],
 'Computer Components':['computer component','pc component','computer part','graphics card','gpu','motherboard','processor'],
 Appliances:['appliance','home appliance','kitchen appliance','home and kitchen'],Accessories:['accessory','accessories','peripheral'],
};
function categoryFromHint(hint:string){
 const key=categoryKey(hint),exact=categoryHints[key]??categories.find(category=>categoryKey(category)===key);
 if(exact)return exact;
 const text=' '+key+' ',matches=Object.entries(categoryHintTerms).filter(([,terms])=>phrase(text,terms)).map(([category])=>category);
 return matches.length===1?matches[0]:null;
}
function inferProductCategory(name:string){
 const text=' '+categoryKey(name)+' ';
 // Match the product being sold, rather than a compatible device mentioned later in its description.
 if(phrase(text,['phone case','mobile case','phone cover','mobile cover','iphone cover','iphone case','back cover','back case','screen protector','tempered glass','phone charger','wall charger','usb charger','magsafe charger','gan charger','charging adapter','power adapter','charger','charging cable','usb cable','power bank','usb hub','phone stand','laptop sleeve','laptop bag','computer mouse','wireless mouse','gaming mouse','mouse','trackball','mx master','mechanical keyboard','wireless keyboard','gaming keyboard','keyboard combo','stylus pen','webcam cover','memory card','usb drive','flash drive','earphone tips','replacement remote'])||/\b(?:case|cover)\b/.test(text)&&!phrase(text,['phone','smartphone','mobile phone','laptop','tablet','camera','television','smart tv','headphone','speaker','router','printer','refrigerator','washing machine']))return 'Accessories';
 if(phrase(text,['smart watch','smartwatch','fitness band','fitness tracker','apple watch','galaxy watch','pixel watch','wearable']))return 'Wearables';
 if(phrase(text,['playstation','play station','ps5','ps4','xbox','nintendo switch','gaming console','game console','console controller','game controller','joy con','steam deck','rog ally','legion go']))return 'Gaming';
 if(phrase(text,['mirrorless camera','dslr','digital camera','action camera','video camera','camcorder','camera lens','camera body','gopro','security camera','web camera']))return 'Cameras & Imaging';
 if(phrase(text,['wifi router','wi fi router','wireless router','mesh wifi','mesh wi fi','wi fi mesh','mesh router','modem router','network switch','access point','network adapter','wifi extender','wi fi extender','range extender','mesh system']))return 'Networking';
 if(phrase(text,['laser printer','ink tank printer','photo printer','multifunction printer','all in one printer','3d printer','printer','scanner','document scanner','ink cartridge','toner cartridge']))return 'Printers & Scanners';
 if(phrase(text,['desktop pc','desktop computer','mini pc','all in one pc','all in one computer','workstation','computer tower','mac mini','mac studio','imac','optiplex','prodesk','elitedesk','thinkcentre','ideacentre','aspire tc','alienware aurora','legion tower']))return 'Desktop Computers';
 if(phrase(text,['graphics card','graphic card','video card','gpu','motherboard','solid state drive','ssd','nvme ssd','hard drive','external ssd','external hard drive','ram module','memory module','processor','computer power supply','pc case','computer case']))return 'Computer Components';
 if(phrase(text,['laptop','notebook','macbook','thinkpad','ideapad','vivobook','zenbook','chromebook','surface laptop','gaming laptop','laptop computer','ultrabook','pavilion','elitebook','probook','inspiron','latitude','xps laptop','aspire','swift','predator','nitro laptop','omen laptop','legion laptop','loq laptop','loq','rog strix','rog zephyrus','zephyrus','tuf gaming laptop','vivobook','yoga laptop']))return 'Laptops';
 if(phrase(text,['tablet','ipad','galaxy tab','surface pro','surface go','lenovo tab','xiaomi pad','redmi pad','oneplus pad','kindle','e reader','ereader']))return 'Tablets';
  if(phrase(text,['smartphone','smart phone','mobile phone','cell phone','cellular phone','iphone','pixel','pixel phone','oneplus','redmi phone','realme phone','poco phone','galaxy phone','galaxy s','galaxy a','galaxy z','galaxy m','samsung s','samsung a','motorola edge','moto g','oppo reno','vivo v','iqoo','nothing phone','nokia phone']))return 'Phones';
 if(phrase(text,['smart tv','television','tv','oled tv','qled tv','monitor','computer display','gaming monitor','projector','bravia','neo qled','mini led tv','digital signage']))return 'TVs & Displays';
 if(phrase(text,['headphone','headphones','earphone','earphones','earbud','earbuds','airpods','galaxy buds','pixel buds','wireless buds','neckband','bluetooth speaker','portable speaker','smart speaker','soundbar','home theater','home theatre','subwoofer','microphone','amplifier','turntable','jbl speaker','bose speaker','sony wh','sony wf','audio system']))return 'Audio';
 if(phrase(text,['refrigerator','fridge','washing machine','washer','dryer','microwave','air conditioner','air conditioning','inverter ac',' ac ','dishwasher','vacuum cleaner','robot vacuum','oven','induction cooktop','induction stove','mixer grinder','food processor','blender','air fryer','water purifier','air purifier','room heater','ceiling fan','water heater','geyser','coffee machine','espresso machine','toaster','rice cooker','chimney']))return 'Appliances';
 // Many retailers omit the generic product type but retain a distinctive product family.
 if(/\b(?:galaxy\s+)?[sazfm]\s?\d{1,3}\b/.test(text)||/\b(?:redmi note|poco [xfm]|realme \d|pixel \d|iphone \d|oneplus \d|oppo find|vivo [vx]\d)\b/.test(text)||/\b(?:samsung\s+)?(?:galaxy\s+)?(?:a|s|z|m)\d{1,3}\s?(?:ultra|plus|fe|pro)?\b/.test(text))return 'Phones';
 if(/\b(?:wh|wf)[- ]\d{3,4}\b/.test(text)||phrase(text,['jbl flip','jbl charge','jbl partybox','bose quietcomfort','sony srs']))return 'Audio';
 if(phrase(text,['dell inspiron','dell latitude','dell xps','dell vostro','hp pavilion','hp elitebook','hp probook','lenovo thinkpad','lenovo ideapad','lenovo yoga','lenovo legion','acer aspire','acer swift','asus vivobook','asus zenbook','asus tuf laptop','macbook air','macbook pro']))return 'Laptops';
 return null;
}
export function suggestCategory(name:string,hint=''){
 const inferred=inferProductCategory(name);
 if(inferred)return inferred;
 return categoryFromHint(hint)??'Other';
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
export function productImportIssue(product:Product){
 if(product.quantity!==null&&(!Number.isFinite(product.quantity)||product.quantity<0||!Number.isInteger(product.quantity)))return 'Enter a whole, non-negative stock quantity';
 if(product.price!==null&&(!Number.isFinite(product.price)||product.price<0))return 'Enter a valid price';
 const invalid=imageFields.filter(field=>clean(product[field])&&!safeImageUrl(clean(product[field])));
 return invalid.length?invalid.map(field=>'Image URL'+(field==='image_url'?'':' '+field.slice(-1))).join(', ')+' must be public HTTPS image links':'';
}
export function normalizeRows(rows:unknown[][],start:number,mapping:Mapping):Product[]{
 const result:Product[]=[];
 for(const row of rows.slice(start+1)){
 const name=clean(row[mapping.name]);
 if(!name||/^(grand total|sub total|subtotal|total|product name|item name|description)$/i.test(name))continue;
 const qty=numeric(row[mapping.quantity]),price=numeric(row[mapping.price]);
 const category=suggestCategory(name,clean(row[mapping.category]));
 const product:Product={agent_knowledge:knowledgeFromRow(rows[start]||[],row),name,sku:clean(row[mapping.sku]),category,quantity:qty,price,offer:clean(row[mapping.offer]),gtin:clean(row[mapping.gtin]),mpn:clean(row[mapping.mpn]),icecat_id:clean(row[mapping.icecat_id]),image_url:clean(row[mapping.image_url]),image_url_2:clean(row[mapping.image_url_2]),image_url_3:clean(row[mapping.image_url_3]),review:category==='Other'};
 product.issue=productImportIssue(product);product.quantity=Number.isFinite(qty)?qty:null;product.price=Number.isFinite(price)?price:null;
 result.push(product);
 }return result;
}
export function readSheets(data:ArrayBuffer){
 const book=XLSX.read(data,{type:'array',cellDates:false});
 return book.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name],{header:1,defval:'',blankrows:false})}));
}

