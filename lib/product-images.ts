import {database} from './server';
import {identifyProduct,safeImageUrl,compatibleModel,type ProductImage} from './product-identification';
const decode=(s:string)=>s.replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#39;|&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
function key(s:string){return s.toLowerCase().replace(/[^a-z0-9]/g,'');}
function relevant(text:string,query:string){if(!compatibleModel(text,query))return false;const target=key(query);const simplified=key(query.replace(/^(Apple|Samsung|Google|Sony)\s+/i,''));let subject=text;if(/^https?:/.test(text)){try{subject=new URL(text).pathname.split('/').pop()||text;}catch{}}const hay=key(subject);if(simplified.length<5)return false;if(/iphone\d+pro(?!max)/.test(simplified)&&!simplified.includes('max')&&hay.includes(simplified+'max')&&!hay.includes(simplified+'cosmic'))return false;return hay.includes(simplified)||hay.includes(target);}
function uniqueImages(images:ProductImage[]){const seen=new Set<string>();return images.filter(i=>{const k=i.url.split('?')[0].replace(/[._](small|medium|large|xlarge)(?:_2x)?(?=\.|$)/g,'');if(seen.has(k))return false;seen.add(k);return true;}).slice(0,3);}
async function html(url:string){const r=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{'User-Agent':'Cartlyst-ProductPreview/1.0','Accept':'text/html'}});if(!r.ok)throw new Error('Image source unavailable');return (await r.text()).slice(0,1800000);}
export function extractSearchImages(text:string,query:string){const found:ProductImage[]=[];for(const m of text.matchAll(/m="([^"]*murl[^"]*)"/g)){try{const d=JSON.parse(decode(m[1]));if(!safeImageUrl(d.murl)||!compatibleModel(d.murl,query)||!compatibleModel(d.t||'',query)||/alamy|shutterstock|gettyimages|istockphoto|dreamstime/i.test(d.murl)||(!relevant(d.murl,query)&&!relevant(d.t,query)))continue;found.push({id:crypto.randomUUID(),url:d.murl,sourceUrl:safeImageUrl(d.purl)?d.purl:undefined,label:'Suggested product photo',origin:'web'});}catch{}}return found;}
export function extractPageImages(text:string,pageUrl:string,query:string){const results:ProductImage[]=[];for(const m of text.matchAll(/(?:src|srcset|data-src)="([^"]+)"/g)){for(const part of decode(m[1]).split(',')){const candidate=part.trim().split(/\s+/)[0];try{const u=new URL(candidate,pageUrl).href;if(!safeImageUrl(u)||!/\.(jpg|jpeg|png|webp)(\?|$)/i.test(u)||!relevant(u,query)||/icon|logo|badge|watch|airpods|chapternav|compare/i.test(u))continue;results.push({id:crypto.randomUUID(),url:u,sourceUrl:pageUrl,label:'Suggested manufacturer photo',origin:'web'});}catch{}}}return uniqueImages(results.sort((a,b)=>Number(/large(?:_2x)?\./.test(b.url))-Number(/large(?:_2x)?\./.test(a.url))));}
export async function lookupImages(name:string,refresh=false){
 const identity=identifyProduct(name),query=identity.query,cacheKey='photos-v3:'+key(query);const cached=await database().prepare('SELECT images,state,updated_at FROM image_cache WHERE query=?').bind(cacheKey).first<{images:string;state:string;updated_at:string}>();
 if(!refresh&&cached&&Date.now()-Date.parse(cached.updated_at)<(cached.state==='suggested'?7*86400000:300000))return {images:JSON.parse(cached.images) as ProductImage[],state:cached.state,identity,cached:true};
 if(!identity.brand&&(query.length<10||!/[0-9]/.test(query)))return {images:[],state:'needs_photos',identity,cached:false};
 let images:ProductImage[]=[];
 const primary=/^(Apple )?iPhone 17 Pro( Max)?$/i.test(query)?'https://www.apple.com/newsroom/2025/09/apple-unveils-iphone-17-pro-and-iphone-17-pro-max/':null;
 if(primary){try{images=extractPageImages(await html(primary),primary,query);}catch{}}
 try{
 if(images.length<3){const search=await html('https://www.bing.com/images/search?q='+encodeURIComponent('"'+query+'" product front back side')+'&form=HDRSC3');const candidates=extractSearchImages(search,query);
 // Prefer source pages from the actual manufacturer when available.
 const official=candidates.find(c=>c.sourceUrl&&/(^|\.)(apple|samsung|sony|dell|lenovo|asus|acer|jbl|hp)\.com$/.test(new URL(c.sourceUrl).hostname));
 if(official?.sourceUrl){try{images=uniqueImages([...images,...extractPageImages(await html(official.sourceUrl),official.sourceUrl,query)]);}catch{}}
 images=uniqueImages([...images,...candidates]);}
 }catch{}
 const state=images.length?'suggested':'needs_photos';await database().prepare('INSERT INTO image_cache (query,images,state,updated_at) VALUES (?,?,?,?) ON CONFLICT(query) DO UPDATE SET images=excluded.images,state=excluded.state,updated_at=excluded.updated_at').bind(cacheKey,JSON.stringify(images),state,new Date().toISOString()).run();
 return {images,state,identity,cached:false};
}

