import { env } from 'cloudflare:workers';
export function database(){if(!env.DB)throw new Error('Inventory storage is unavailable. Please try again.');return env.DB;}
export function bucket(){if(!env.BUCKET)throw new Error('File storage is unavailable. Please try again.');return env.BUCKET;}
export function localPrototype(){return env.CARTLYST_LOCAL_PROTOTYPE==='1';}
export function ownerIdentity(req:Request){
 const settings=env as unknown as Record<string,string|undefined>;
 return localPrototype()||settings.TRUST_SITES_IDENTITY==='1'?req.headers.get('oai-authenticated-user-id')||null:null;
}
export async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
export function cookie(req:Request,name:string){return req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)??'';}
export function requestOrigin(req:Request){
 const origin=(env as unknown as Record<string,string|undefined>).CARTLYST_PUBLIC_ORIGIN;
 return origin?new URL(origin).origin:new URL(req.url).origin;
}
export function sameOrigin(req:Request){const origin=req.headers.get('origin');if(origin&&origin!==requestOrigin(req))throw new Error('Request origin is not allowed.');}
function adminSettings(){
 const bindings=env as unknown as Record<string,string|undefined>;
 return {
  passwordHash:bindings.ADMIN_PASSWORD_HASH||process.env.ADMIN_PASSWORD_HASH,
  password:bindings.ADMIN_PASSWORD||process.env.ADMIN_PASSWORD,
  secret:bindings.ADMIN_SESSION_SECRET||process.env.ADMIN_SESSION_SECRET,
 };
}
export function adminConfigured(){
 const settings=adminSettings();
 return !!(settings.secret&&(settings.passwordHash||settings.password));
}
const encoder=new TextEncoder();
const bytes=(hex:string)=>Uint8Array.from(hex.match(/../g)||[],value=>parseInt(value,16));
const hex=(binary:ArrayBuffer)=>Array.from(new Uint8Array(binary),value=>value.toString(16).padStart(2,'0')).join('');
async function adminKey(){
 const settings=adminSettings();
 const key=await hash(settings.secret+':'+(settings.passwordHash||settings.password));
 return crypto.subtle.importKey('raw',encoder.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
export async function admin(req:Request){
 const [expiry,sig]=cookie(req,'cl_admin').split('.');
 if(!adminConfigured()||!/^\d{13}$/.test(expiry)||!sig||!/^[a-f0-9]{64}$/.test(sig)||
    Number(expiry)<=Date.now()||Number(expiry)>Date.now()+86401000)return false;
 return crypto.subtle.verify('HMAC',await adminKey(),bytes(sig),encoder.encode(expiry));
}
export async function login(username:string,password:string){
 if(username!=='admin'||!adminConfigured())return null;
 const settings=adminSettings();
 let expected:string, actual:string;
 if(settings.passwordHash){
  const match=/^pbkdf2-sha256:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(settings.passwordHash);
  if(!match)return null;
  const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  actual=hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(match[1]),iterations:100000},key,256));
  expected=match[2];
 }else{
  actual=await hash(password);expected=await hash(settings.password!);
 }
 let difference=0;
 for(let index=0;index<expected.length;index++)difference|=expected.charCodeAt(index)^actual.charCodeAt(index);
 if(difference)return null;
 const expiry=String(Date.now()+86400000);
 const signature=hex(await crypto.subtle.sign('HMAC',await adminKey(),encoder.encode(expiry)));
 return expiry+'.'+signature;
}
export const secureCookie=(req:Request,name:string,value:string,maxAge:number)=>name+'='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+maxAge+(requestOrigin(req).startsWith('https:')?'; Secure':'');
export function failure(error:unknown){console.error(error);return Response.json({error:error instanceof Error?error.message:'Unable to complete this request.'},{status:400});}
export async function canManage(req:Request,storeId:string){const row=await database().prepare('SELECT owner_hash,owner_identity FROM stores WHERE id = ?').bind(storeId).first<{owner_hash:string;owner_identity:string|null}>();return !!row&&(localPrototype()||row.owner_identity==='cartlyst:demo'&&await admin(req)||!!ownerIdentity(req)&&row.owner_identity===ownerIdentity(req)||!!cookie(req,'cl_retailer')&&row.owner_hash===await hash(cookie(req,'cl_retailer')));}
