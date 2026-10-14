export function imageDetails(bytes:Uint8Array):{width:number;height:number;type:string}|null{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<30)return null;
 if(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&String.fromCharCode(...bytes.slice(-8,-4))==='IEND')return {width:v.getUint32(16),height:v.getUint32(20),type:'image/png'};
 if(bytes[0]===255&&bytes[1]===216){if(!bytes.slice(-32).some((b,i,a)=>b===255&&a[i+1]===217))return null;let p=2;while(p+8<bytes.length){if(bytes[p++]!==255)continue;const marker=bytes[p++];if(marker===216||marker===217||marker===0)continue;if(marker===218)break;const length=v.getUint16(p);if(length<2||p+length>bytes.length)return null;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker))return {height:v.getUint16(p+3),width:v.getUint16(p+5),type:'image/jpeg'};p+=length;}return null;}
 if(String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'){
  const kind=String.fromCharCode(...bytes.slice(12,16));
  if(v.getUint32(4,true)+8>bytes.length)return null;
  if(kind==='VP8X')return {width:1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height:1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16),type:'image/webp'};
  if(kind==='VP8 '&&bytes[23]===157&&bytes[24]===1&&bytes[25]===42)return {width:v.getUint16(26,true)&16383,height:v.getUint16(28,true)&16383,type:'image/webp'};
  if(kind==='VP8L'&&bytes[20]===47){const bits=v.getUint32(21,true);return {width:(bits&16383)+1,height:((bits>>>14)&16383)+1,type:'image/webp'};}
 }
 return null;
}
export function acceptableImage(details:ReturnType<typeof imageDetails>){return !!details&&Math.max(details.width,details.height)>=640&&Math.min(details.width,details.height)>=200&&details.width*details.height<=40000000;}
