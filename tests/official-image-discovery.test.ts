import assert from 'node:assert/strict';
import {discoverOfficialGallery,exactOfficialModel,extractOfficialGallery,hasDiscoverableModel,officialSearchPages,trustedOfficialPage} from '../lib/official-image-discovery.ts';

const page='https://www.apple.com/in/shop/buy-iphone/iphone-16';
const image='https://store.storeimages.cdn-apple.com/iphone-16-black.jpg';
function productPage(name='iPhone 16',url=image,extra:Record<string,unknown>={}){
 return '<title>'+name+' | Apple</title><h1>'+name+'</h1><script type="application/ld+json">'+JSON.stringify({'@type':'Product',name,brand:'Apple',image:[url],...extra})+'</script>';
}
assert.equal(exactOfficialModel('Apple iPhone 16','iPhone 16 128GB Black'),true);
for(const sibling of ['iPhone 16 Pro','iPhone 16 Pro Max','iPhone 16 Plus','iPhone 16e','iPhone 15','iPhone 17','iPhone 16 case','iPhone 16 vs iPhone 16 Pro']){
 assert.equal(exactOfficialModel(sibling,'iPhone 16'),false,sibling);
 assert.equal(extractOfficialGallery(productPage(sibling),page,'iPhone 16'),null,sibling);
}
assert.ok(extractOfficialGallery(productPage(),page,'Apple iPhone 16'));
assert.equal(extractOfficialGallery(productPage('iPhone 16','https://store.storeimages.cdn-apple.com/iphone-16-pro.jpg'),page,'iPhone 16'),null);
assert.equal(extractOfficialGallery(productPage('iPhone 16',image,{name:'iPhone 16 Pro'}),page,'iPhone 16'),null);
assert.equal(extractOfficialGallery(productPage('iPhone 16',image,{brand:'Samsung'}),page,'iPhone 16'),null);
assert.equal(extractOfficialGallery('<title>Apple home</title>'+productPage().replace(/<title>[\s\S]*?<\/title>|<h1>[\s\S]*?<\/h1>/g,''),page,'iPhone 16'),null);
assert.equal(extractOfficialGallery('<title>iPhone 16</title><meta property="og:image" content="'+image+'">',page,'iPhone 16'),null,'Unverified social images are not product records');
assert.equal(extractOfficialGallery(productPage('iPhone 16',image,{color:'Black'}),page,'iPhone 16 White'),null);
assert.equal(extractOfficialGallery(productPage('iPhone 16',image,{color:'Black'}),page,'iPhone 16 Black')?.color,'Black');
assert.equal(extractOfficialGallery(productPage('iPhone 16',image,{color:'Black'}),page,'iPhone 16 Black White'),null);
for(const url of ['http://www.apple.com/in/iphone-16','https://www.apple.com.evil.example/iphone-16','https://www.apple.com:8443/iphone-16','https://user:password@www.apple.com/iphone-16','https://127.0.0.1/iphone-16'])assert.equal(trustedOfficialPage(url,'Apple'),false,url);
for(const url of ['https://evil.example/iphone-16.jpg','http://store.storeimages.cdn-apple.com/iphone-16.jpg','https://store.storeimages.cdn-apple.com/logo.png','https://127.0.0.1/iphone-16.jpg'])assert.equal(extractOfficialGallery(productPage('iPhone 16',url),page,'iPhone 16'),null,url);
for(const name of ['Dell Inspiron 14','LG 55-inch OLED TV','LG 1.5 Ton 5 Star AC','Apple iPad Air','Apple AirPods Pro','Belkin 65W Charger'])assert.equal(hasDiscoverableModel(name),false,name);
for(const name of ['Apple iPhone 16','OnePlus 13 5G','Logitech MX Master 3S','JBL Flip 7 Bluetooth Speaker','Sony WH-1000XM6','LG OLED55C46LA'])assert.equal(hasDiscoverableModel(name),true,name);

const mousePage='https://www.logitech.com/en-in/shop/p/mx-master-3s';
const mouseImage='https://resource.logitech.com/mx-master-3s-graphite.png';
const mouseHtml='<title>MX Master 3S Wireless Mouse - Optical Sensor | Logitech</title><script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'MX Master 3S',brand:'Logitech',image:[mouseImage],model:[{'@type':'ProductModel',name:'MX Master 3S Graphite',color:'Graphite',image:[mouseImage]},{'@type':'ProductModel',name:'MX Master 3S Pale Grey',color:'Pale Grey',image:['https://resource.logitech.com/mx-master-3s-grey.png']}]})+'</script>';
assert.equal(extractOfficialGallery(mouseHtml,mousePage,'Logitech MX Master 3S')?.images[0].url,mouseImage);
assert.equal(extractOfficialGallery(mouseHtml,mousePage,'Logitech MX Master 3S Graphite')?.color,'Graphite');
assert.equal(extractOfficialGallery(mouseHtml,mousePage,'Logitech MX Master 3S Black'),null,'Do not call graphite black');

const encoded='https://www.bing.com/ck/a?u=a1'+btoa(page);
assert.deepEqual(officialSearchPages('<a href="'+encoded+'">Official</a><a href="https://evil.example/iphone-16">Fake</a><a href="'+page+'">Duplicate</a>','Apple'),[page]);
const html=(value:string)=>new Response(value,{headers:{'content-type':'text/html'}});
let calls:string[]=[];
const fetcher:typeof fetch=async input=>{
 const url=String(input);calls.push(url);
 if(url.startsWith('https://www.bing.com/search?'))return html('<a href="'+encoded+'">iPhone 16</a>');
 assert.equal(url,page);return html(productPage());
};
const result=await discoverOfficialGallery('Apple iPhone 16',fetcher);
assert.equal(result?.model,'Apple iPhone 16');assert.equal(result?.images[0].url,image);assert.equal(calls.length,2);
calls=[];assert.equal(await discoverOfficialGallery('LG 55-inch OLED TV',fetcher),null);assert.equal(calls.length,0,'Ambiguous names make no network requests');
const redirectCalls:string[]=[];
assert.equal(await discoverOfficialGallery('iPhone 16',async input=>{
 const url=String(input);redirectCalls.push(url);
 return url.startsWith('https://www.bing.com/search?')?html('<a href="'+page+'">Official</a>'):new Response(null,{status:302,headers:{location:'https://127.0.0.1/private'}});
}),null);
assert.equal(redirectCalls.length,2,'Never follow a private or untrusted redirect');
assert.equal(await discoverOfficialGallery('iPhone 16',async()=>{throw new DOMException('Timeout','AbortError');}),null);
assert.equal(await discoverOfficialGallery('iPhone 16',async()=>new Response('large',{headers:{'content-type':'text/html','content-length':'2000001'}})),null);
console.log('Passed exact official product discovery, iPhone generation/variant/case rejection, color and brand checks, official-host boundaries, search decoding, ambiguous-name abstention, redirect safety, timeouts and download bounds (offline).');
