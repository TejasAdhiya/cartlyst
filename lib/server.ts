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
function secrets(){const e=env as unknown as Record<string,string>;return {password:e.ADMIN_PASSWORD||process.env.ADMIN_PASSWORD,secret:e.ADMIN_SESSION_SECRET||process.env.ADMIN_SESSION_SECRET};}
async function signature(text:string){const {secret}=secrets();if(!secret)throw new Error('Admin access is not configured.');const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function admin(req:Request){const [expiry,sig]=cookie(req,'cl_admin').split('.');return !!expiry&&Number(expiry)>Date.now()&&Number(expiry)<Date.now()+86401000&&sig===await signature(expiry);}
export async function login(password:string){const expected=secrets().password;if(!expected)throw new Error('Admin access is not configured.');if(await hash(password)!==await hash(expected))return null;const expiry=String(Date.now()+86400000);return expiry+'.'+await signature(expiry);}
export const secureCookie=(req:Request,name:string,value:string,maxAge:number)=>name+'='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+maxAge+(requestOrigin(req).startsWith('https:')?'; Secure':'');
export function failure(error:unknown){console.error(error);return Response.json({error:error instanceof Error?error.message:'Unable to complete this request.'},{status:400});}
export async function canManage(req:Request,storeId:string){const row=await database().prepare('SELECT owner_hash,owner_identity FROM stores WHERE id = ?').bind(storeId).first<{owner_hash:string;owner_identity:string|null}>();return !!row&&(localPrototype()||row.owner_identity==='cartlyst:demo'&&await admin(req)||!!ownerIdentity(req)&&row.owner_identity===ownerIdentity(req)||!!cookie(req,'cl_retailer')&&row.owner_hash===await hash(cookie(req,'cl_retailer')));}
