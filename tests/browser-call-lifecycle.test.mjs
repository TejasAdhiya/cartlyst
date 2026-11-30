import assert from 'node:assert/strict';
import {build} from 'esbuild';
// Run the real provider's event handlers with an offline SDK and lightweight hooks.
// No microphone, provider network traffic or paid call is used.
let states=[],refs=[],stateIndex=0,refIndex=0,client;
globalThis.__voiceTest={
 useState(initial){const index=stateIndex++;if(!(index in states))states[index]=typeof initial==='function'?initial():initial;return [states[index],value=>{states[index]=typeof value==='function'?value(states[index]):value;}];},
 useRef(initial){const index=refIndex++;return refs[index]||=( {current:initial});},
 jsx(type,props){return {type,props};},
 Client:class {handlers={};constructor(){client=this;}on(name,fn){this.handlers[name]=fn;}emit(name,value){this.handlers[name]?.(value);}async start(){return {id:'11111111-1111-4111-8111-111111111111'};}end(){this.emit('error',{message:'transport cleanup'});this.emit('call-end');}async stop(){}},
};
const compiled=await build({entryPoints:['app/browser-call-provider.tsx'],bundle:true,platform:'node',format:'esm',write:false,jsx:'automatic',loader:{'.css':'empty'},plugins:[{name:'voice-lifecycle-runtime',setup(b){
 const mocks={react:`export const useState=globalThis.__voiceTest.useState,useRef=globalThis.__voiceTest.useRef;export const createContext=()=>({Provider:'provider'}),useContext=()=>null,useEffect=()=>{};`,
 'react/jsx-runtime':`export const jsx=globalThis.__voiceTest.jsx,jsxs=jsx,Fragment='fragment';`,
 'react-dom':`export const createPortal=children=>children;`,
 'motion/react':`export const useReducedMotion=()=>true,AnimatePresence='presence',motion=new Proxy({},{get:(_,name)=>name});`,
 'lucide-react':`export const ArrowDownLeft='',ArrowUpRight='',AudioLines='',Check='',ChevronDown='',ClosedCaption='',Headphones='',Mic='',MicOff='',Phone='',PhoneIncoming='',PhoneOff='',ShieldCheck='',Store='',Volume2='',X='';`,
 '@vapi-ai/web':`export default globalThis.__voiceTest.Client;`};
 b.onResolve({filter:/^(react|react\/jsx-runtime|react-dom|motion\/react|lucide-react|@vapi-ai\/web)$/},args=>({path:args.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path]}));
}}]});
const {default:Provider}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const original={fetch:globalThis.fetch,window:globalThis.window,document:globalThis.document,navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator'),setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout};
let events=0;
globalThis.window={isSecureContext:true,dispatchEvent(){events++;}};
globalThis.document={body:{}};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}}});
globalThis.setTimeout=()=>1;globalThis.clearTimeout=()=>{};
globalThis.fetch=async input=>Response.json(String(input).startsWith('/api/web-call?')?{configured:true}:String(input)==='/api/web-call'?{publicKey:'test-public',assistantId:'assistant',conversationId:'record',assistantOverrides:{}}:{saved:true});
function render(){stateIndex=0;refIndex=0;return Provider({children:null});}
function find(node,className){if(!node)return null;if(Array.isArray(node)){for(const child of node){const match=find(child,className);if(match)return match;}return null;}if(typeof node!=='object')return null;if(node.props?.className===className)return node;return find(node.props?.children,className);}
async function start(){states=[];refs=[];states[0]={id:'store',name:'Test store'};states[14]=true;const view=render();find(view,'web-start-call').props.onClick();for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(client);}
try{
 await start();client.emit('call-start');assert.equal(states[1],'connected');client.emit('call-end');assert.equal(states[1],'ended');assert.equal(states[2],'');client.emit('error',{message:'cleanup after normal completion'});assert.equal(states[1],'ended');assert.equal(states[2],'');assert.equal(events,1);
 await start();client.emit('call-start');const view=render();find(view,'web-hang-up').props.onClick();for(let i=0;i<3;i++)await Promise.resolve();assert.equal(states[1],'ended');assert.equal(states[2],'');
 await start();client.emit('error',{name:'NotAllowedError'});assert.equal(states[1],'error');assert.match(states[2],/denied/);client.emit('call-end');assert.equal(states[1],'error');
 console.log('Real browser-call lifecycle: remote completion, local hang-up, late cleanup errors and genuine pre-connect failures passed (offline).');
}finally{globalThis.fetch=original.fetch;globalThis.window=original.window;globalThis.document=original.document;if(original.navigator)Object.defineProperty(globalThis,'navigator',original.navigator);globalThis.setTimeout=original.setTimeout;globalThis.clearTimeout=original.clearTimeout;delete globalThis.__voiceTest;}
