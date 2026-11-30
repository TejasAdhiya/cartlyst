import manifest from './manufacturer-gallery.json' with {type:'json'};
export type GalleryVariant={color:string;sourceUrl?:string;images:{url:string;label:string;description?:string;asset?:string;width?:number;height?:number;digest?:string}[]};
export type GalleryEntry={model:string;brand:string;sourceUrl:string;aliases:string[];variants:GalleryVariant[]};
export const galleries=manifest as GalleryEntry[];
// Finishes are not color families: blue is not mist blue, silver is not silver
// shadow, and black titanium is not black. Only spelling aliases normalize.
const colors=['cosmic orange','cobalt violet','silver shadow','pink gold','sky blue','mist blue','mistblue','space gray','space grey','space black','jet black','phantom black','onyx black','deep blue','navy blue','light blue','dark blue','black titanium','white titanium','blue titanium','natural titanium','desert titanium','titanium gray','titanium grey','ultramarine','lavender','graphite','midnight','starlight','titanium','purple','violet','gray','grey','black','white','silver','pink','teal','sage','blue','orange','green','red','gold'];
const colorPattern=colors.slice().sort((a,b)=>b.length-a.length).map(c=>c.replace(/ /g,'\\s+')).join('|');
const colorText=(value:string)=>value.toLowerCase().trim().replace(/[_-]/g,' ').replace(/\s+/g,' ');
export type ColorSource='name'|'sku'|'';
export type ProductPhotoContext={name:string;color:string;colorSource:ColorSource;colorConflict:boolean};
type ColorHint={color:string;raw:string;conflict:boolean;colors:string[]};

/** Only documented spelling aliases; never substitute a nearby finish. */
export function normalizeColor(value:string){const color=colorText(value);return color==='mistblue'?'mist blue':color.replace(/\bgrey\b/g,'gray');}
function nameColorHint(name:string):ColorHint{
 const matches=[...colorText(name).matchAll(new RegExp('\\b('+colorPattern+')\\b','g'))].map(m=>m[1]);
 const found=[...new Set(matches.map(normalizeColor))];
 return {color:found.length===1?found[0]:'',raw:matches[0]||'',conflict:found.length>1,colors:found};
}
const skuColors:Record<string,string>={BLK:'black',SLV:'silver',BLU:'blue',GRY:'gray',GREY:'gray',GRAY:'gray',GRN:'green',WHT:'white',ORG:'orange',PNK:'pink',GLD:'gold',PUR:'purple',VLT:'violet',LAV:'lavender'};
for(const color of colors)skuColors[color.toUpperCase()]=normalizeColor(color);
function skuColorHint(sku:string):ColorHint{
 // A whole delimited suffix is required. Never decode embedded manufacturer
 // part numbers (SM-S948BZKCINS) or non-final tokens (PHONE-BLK-256).
 const tokens=sku.trim().toUpperCase().split(/[-_./\s]+/).filter(Boolean);
 if(tokens.length<2)return {color:'',raw:'',conflict:false,colors:[]};
 let end=tokens.length,raw='';const found:string[]=[];
 while(end>0){
  let consumed=0;
  for(let length=Math.min(3,end);length>0;length--){
   const start=end-length;
   if(!found.length&&start===0)continue;
   const token=tokens.slice(start,end).join(' '),color=skuColors[token];
   if(color){found.push(color);raw ||= token.toLowerCase();consumed=length;break;}
  }
  if(!consumed)break;
  end-=consumed;
 }
 const distinct=[...new Set(found.reverse())];
 return {color:distinct.length===1?distinct[0]:'',raw,conflict:distinct.length>1,colors:distinct};
}
function productColorHint(name:string,sku:string){
 const explicit=nameColorHint(name);
 if(explicit.color||explicit.conflict)return {...explicit,colorSource:'name' as const};
 const suffix=skuColorHint(sku);
 return {...suffix,colorSource:(suffix.color||suffix.conflict?'sku':'') as ColorSource};
}
export function requestedColor(name:string){return nameColorHint(name).color;}

/** A lookup name includes a SKU-only color, without changing the saved title.
 * Ambiguous suffixes remain ambiguous in the lookup name, rather than becoming
 * an apparently colorless request. Callers should abstain on colorConflict.
 */
export function productPhotoContext(name:string,sku=''):ProductPhotoContext{
 const hint=productColorHint(name,sku),title=name.trim().replace(/\s+/g,' ');
 return {name:hint.colorSource==='sku'?title+' '+hint.colors.join(' '):title,color:hint.color,colorSource:hint.colorSource,colorConflict:hint.conflict};
}
export function catalogKey(name:string){return name.toLowerCase().replace(/[_-]/g,' ').replace(/\+/g,' plus ').replace(/\b\d+\s*(gb|tb)\b/g,'').replace(/\b(?:wireless headphones|bluetooth speaker|5g|smartphone)\b/g,'').replace(new RegExp('\\b('+colorPattern+')\\b','g'),'').trim().replace(/^(apple|samsung|sony|google|jbl|logitech)\s+/,'').replace(/[^a-z0-9]/g,'');}

export type GalleryResolution={
 entry:GalleryEntry;variant:GalleryVariant;
 /** A request has a color hint; this does not verify a reference image's color. */
 colorSpecified:boolean;
 requestedColor:string;colorSource:ColorSource;
 /** True only for an exact finish or its documented spelling alias. */
 colorMatched:boolean;
 matchType:'exact-color'|'color-alias'|'model-reference';
};
export function resolveGallery(name:string,sku=''):GalleryResolution|null{
 const hint=productColorHint(name,sku);
 if(hint.conflict)return null;
 const key=catalogKey(name),entry=galleries.find(g=>[g.model,...g.aliases].some(alias=>catalogKey(alias)===key));
 if(!entry)return null;
 const reference=entry.variants.find(v=>colorText(v.color)==='manufacturer reference');
 const variant=hint.color?entry.variants.find(v=>normalizeColor(v.color)===hint.color)||reference:reference||entry.variants[0];
 if(!variant)return null;
 const colorMatched=!!hint.color&&normalizeColor(variant.color)===hint.color;
 const matchType=!colorMatched?'model-reference':colorText(variant.color)===colorText(hint.colorSource==='name'?hint.raw:hint.color)?'exact-color':'color-alias';
 return {entry,variant,colorSpecified:!!hint.color,requestedColor:hint.color,colorSource:hint.colorSource,colorMatched,matchType};
}
export function exactPhoneVariant(title:string){const text=title.toLowerCase().replace(/\+/g,' plus ').replace(/[_-]/g,' ');return text.match(/\b(?:iphone\s*\d+\s*(?:pro\s*max|pro|plus|mini|e)?|galaxy\s*s\d+\s*(?:ultra|plus|\+|fe)?|pixel\s*\d+\s*(?:pro\s*xl|pro\s*fold|pro|a)?)\b/)?.[0].replace(/\s+/g,'').replace('+','plus')||'';}
export function catalogTitleMatches(title:string,name:string){const requested=exactPhoneVariant(name);if(requested){const returned=exactPhoneVariant(title);return !!returned&&returned===requested;}const codes=name.match(/\b[A-Z]{1,4}-?\d[A-Z0-9-]{4,}\b/gi);if(codes?.length)return codes.every(code=>catalogKey(title).includes(catalogKey(code)));const strip=(s:string)=>s.replace(/^(apple|samsung|sony|google|jbl|logitech|lg|dell|lenovo|asus|hp)\s+/i,'');const a=catalogKey(strip(name)),b=catalogKey(strip(title));return a.length>=6&&b.includes(a);}
export function extractProductRecords(html:string){const found:Record<string,unknown>[]=[];function visit(value:unknown){if(Array.isArray(value)){value.forEach(visit);return;}if(!value||typeof value!=='object')return;const node=value as Record<string,unknown>;if(node['@type']==='Product')found.push(node);for(const key of ['@graph','hasVariant'])if(node[key])visit(node[key]);}for(const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{visit(JSON.parse(match[1]));}catch{}}return found;}

export function inferPartNumber(name:string,brand:string){const patterns:Record<string,RegExp>={LG:/\bOLED\d{2}[A-Z0-9]{4,}\b/i,Samsung:/\b(?:[QU][AE]\d{2}[A-Z0-9]{5,}|SM-[A-Z]\d{3}[A-Z0-9]+)\b/i,Sony:/\b(?:XR|KD|K)-?\d{2}[A-Z0-9]{3,}\b/i};return name.match(patterns[brand]||/$^/)?.[0]||'';}
