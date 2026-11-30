import {createHash,timingSafeEqual} from 'node:crypto';
import {createServer,request} from 'node:http';

const digest = value => createHash('sha256').update(value).digest();

export function startGateway({port,workerPort,password,noIndex=false}){
 const expected=password ? digest('cartlyst:'+password) : null;
 return createServer((req,res)=>{
  if(req.method==='GET'&&req.url==='/healthz'){
   const check=request({hostname:'127.0.0.1',port:workerPort,path:'/',timeout:5000}, upstream=>{
    upstream.resume();
    res.writeHead(upstream.statusCode===200?200:503,{'Cache-Control':'no-store'}).end();
   });
   check.on('timeout',()=>check.destroy());
   check.on('error',()=>res.writeHead(503).end());
   check.end();
   return;
  }
  if(expected){
   const authorization=req.headers.authorization||'';
   const value=authorization.startsWith('Basic ') ? Buffer.from(authorization.slice(6),'base64') : Buffer.alloc(0);
   if(!timingSafeEqual(digest(value),expected)){
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="Cartlyst", charset="UTF-8"','Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}).end('Sign in to open Cartlyst.');
    return;
   }
  }
  const headers={...req.headers};
  delete headers.authorization;
  delete headers['oai-authenticated-user-id'];
  const upstream=request({hostname:'127.0.0.1',port:workerPort,path:req.url,method:req.method,headers}, response=>{
   if(expected)response.headers['cache-control']='private, no-store';
   if(noIndex)response.headers['x-robots-tag']='noindex';
   res.writeHead(response.statusCode||502,response.headers);
   response.pipe(res);
  });
  upstream.on('error',()=>{if(res.headersSent)res.destroy();else res.writeHead(503).end('Cartlyst is starting. Try again shortly.');});
  req.on('aborted',()=>upstream.destroy());
  req.pipe(upstream);
 }).listen(port,'0.0.0.0');
}
