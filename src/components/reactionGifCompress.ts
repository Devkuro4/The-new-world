// Browser-only animated GIF optimization. No network calls or external codecs.
export const TARGET_GIF=300_000, MAX_SOURCE_GIF=12_000_000;
const MAX_PIXELS=4_000_000, MAX_FRAMES=360, MAX_DECODE_PIXELS=36_000_000;
type Frame={pixels:Uint8Array;delay:number};
// Fixed 256-entry palette, transparent index zero. Reset LZW dictionary before
// it would need a tenth bit; this keeps the encoder small and deterministic.
export function encodeReactionGif(w:number,h:number,frames:Frame[],levels=6,limit=Infinity):Uint8Array | undefined {
 const out:number[]=[];const byte=(...xs:number[])=>{for(const x of xs)out.push(x&255);};const word=(x:number)=>byte(x,x>>8);
 const ascii=(s:string)=>{for(const c of s)byte(c.charCodeAt(0));};
 ascii('GIF89a');word(w);word(h);byte(0xf7,0,0);byte(0,0,0);
 for(let i=0;i<255;i++){const r=Math.floor(i/(levels*levels)),g=Math.floor(i/levels)%levels,b=i%levels;byte(Math.round(Math.min(r,levels-1)*255/(levels-1)),Math.round(g*255/(levels-1)),Math.round(b*255/(levels-1)));}
 byte(0x21,0xff,11);ascii('NETSCAPE2.0');byte(3,1,0,0,0);
 for(const f of frames){
  byte(0x21,0xf9,4,0x09);word(Math.max(1,Math.min(65535,f.delay)));byte(0,0);
  byte(0x2c);word(0);word(0);word(w);word(h);byte(0,8);
  const compressed:number[]=[];let bits=0,acc=0;
  const code=(x:number)=>{acc|=x<<bits;bits+=9;while(bits>=8){compressed.push(acc&255);acc>>>=8;bits-=8;}};
  let dict=new Map<number,number>(),next=258;code(256);let prefix=f.pixels[0];
  for(let i=1;i<f.pixels.length;i++){const k=f.pixels[i],key=prefix*256+k,found=dict.get(key);if(found!==undefined){prefix=found;continue;}code(prefix);if(next<510){dict.set(key,next++);}else{code(256);dict=new Map();next=258;}prefix=k;}
  code(prefix);code(257);if(bits)compressed.push(acc&255);
  for(let i=0;i<compressed.length;i+=255){const part=compressed.slice(i,i+255);byte(part.length,...part);}byte(0);if(out.length+1>limit)return undefined;
 }
 byte(0x3b);return Uint8Array.from(out);
}
type DecodedFrame={image:VideoFrame};
type GifDecoder={tracks:{ready:Promise<void>;selectedTrack:{frameCount:number}|null};decode:(opts:{frameIndex:number})=>Promise<DecodedFrame>;close:()=>void};
type DecoderCtor=new(options:{data:ArrayBuffer;type:string})=>GifDecoder;
export async function compressReactionGif(file:File):Promise<File>{
 if(file.size<=TARGET_GIF)return file;
 if(file.size>MAX_SOURCE_GIF)throw Error('Original GIF exceeds 12 MB safety limit');
 const Decoder=(globalThis as unknown as {ImageDecoder?:DecoderCtor}).ImageDecoder;
 if(!Decoder)throw Error('Automatic GIF compression requires a recent Chromium browser (Chrome or Edge)');
 const data=await file.arrayBuffer(),header=new Uint8Array(data,0,Math.min(10,data.byteLength));
 if(header.length<10||String.fromCharCode(...header.slice(0,3))!=='GIF')throw Error('Not a GIF');
 const sw=header[6]+256*header[7],sh=header[8]+256*header[9];
 if(!sw||!sh||sw*sh>MAX_PIXELS)throw Error('GIF dimensions exceed safe decoding limits');
 const decoder=new Decoder({data,type:'image/gif'});
 try{
  await decoder.tracks.ready;const count=decoder.tracks.selectedTrack?.frameCount||0;
  if(count<2)throw Error('GIF must be animated');
  if(count>MAX_FRAMES||count*sw*sh>MAX_DECODE_PIXELS)throw Error('GIF exceeds safe frame decoding limits');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Canvas unavailable');
  // Decode once at a bounded size, retain timing for all original frames.
  const scale=Math.min(1,480/Math.max(sw,sh));const bw=Math.max(1,Math.round(sw*scale)),bh=Math.max(1,Math.round(sh*scale));canvas.width=bw;canvas.height=bh;
  const raw:{rgba:Uint8ClampedArray;delay:number}[]=[];
  for(let i=0;i<count;i++){const {image}=await decoder.decode({frameIndex:i});try{ctx.clearRect(0,0,bw,bh);ctx.drawImage(image,0,0,bw,bh);raw.push({rgba:ctx.getImageData(0,0,bw,bh).data,delay:Math.max(1,Math.round((image.duration??100000)/10000))});}finally{image.close();}if(i%8===0)await new Promise<void>(r=>setTimeout(r,0));}
  for(const [edge,step,levels] of [[480,1,6],[360,1,6],[280,1,5],[240,2,5],[180,2,4],[144,3,4],[112,4,3],[80,6,3]]){
   const s=Math.min(1,edge/Math.max(bw,bh)),w=Math.max(1,Math.round(bw*s)),h=Math.max(1,Math.round(bh*s));const frames:Frame[]=[];
   const stride=Math.min(step,Math.max(1,Math.floor(count/2)));
   for(let i=0;i<count;i+=stride){const pixels=new Uint8Array(w*h),rgba=raw[i].rgba;let delay=0;for(let j=i;j<Math.min(i+stride,count);j++)delay+=raw[j].delay;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(Math.min(bh-1,Math.floor((y+.5)*bh/h))*bw+Math.min(bw-1,Math.floor((x+.5)*bw/w)))*4;const q=(v:number)=>Math.round(v*(levels-1)/255);pixels[y*w+x]=rgba[p+3]<128?0:1+q(rgba[p])*levels*levels+q(rgba[p+1])*levels+q(rgba[p+2]);}
    frames.push({pixels,delay});
   }
   const bytes=encodeReactionGif(w,h,frames,levels,TARGET_GIF);if(bytes&&bytes.length<=TARGET_GIF)return new File([new Uint8Array(bytes)],file.name,{type:'image/gif',lastModified:file.lastModified});
   await new Promise<void>(r=>setTimeout(r,0));
  }
  throw Error('Could not reduce GIF below 300 KB without excessive quality loss');
 }finally{decoder.close();}
}
