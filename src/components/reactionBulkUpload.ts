import JSZip from 'jszip';
import {compressReactionGif,MAX_SOURCE_GIF} from './reactionGifCompress';
export const MAX_GIF=300000, MAX_BATCH=300, MAX_ZIP=500_000_000, MAX_TOTAL=100_000_000;
export type UploadItem={tag:string;file:File;originalSize?:number};
export function categoryFromPath(path:string,tags:string[]):string|undefined {
 const parts=path.replace(/\\/g,'/').split('/');
 if(parts.some(p=>p==='..'||p==='.'||!p)||parts.length<2)return;
 const raw=parts[parts.length-2].toLowerCase();
 const tag=raw==='animekick'?'kick':raw;
 return tags.includes(tag)?tag:undefined;
}
// Bound the output of each streaming ZIP entry, even if its declared size is false.
async function bounded(entry:JSZip.JSZipObject):Promise<Uint8Array>{
 return new Promise((resolve,reject)=>{
  const stream=(entry as unknown as {internalStream:(type:string)=>{on:(event:string,fn:(value:any)=>void)=>unknown;pause:()=>void;resume:()=>void}}).internalStream('uint8array');let count=0,failed=false;const chunks:Uint8Array[]=[];
  stream.on('data',(chunk:Uint8Array)=>{if(failed)return;count+=chunk.length;if(count>MAX_SOURCE_GIF){failed=true;stream.pause();reject(Error('Original GIF exceeds 50 MB'));return;}chunks.push(chunk);});
  stream.on('error',reject);stream.on('end',()=>{if(failed)return;const result=new Uint8Array(count);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length;}resolve(result);});stream.resume();
 });
}
export async function readReactionZip(file:File,tags:string[]){
 if(file.size>MAX_ZIP)throw Error('ZIP exceeds 500 MB');
 const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const entries=Object.values(zip.files).filter(e=>!e.dir&&!e.name.startsWith('__MACOSX/'));
 if(entries.length>MAX_BATCH)throw Error('Maximum 300 files per ZIP');
 const items:UploadItem[]=[],issues:string[]=[];let total=0;
 for(const entry of entries){try{
  const path=entry.unsafeOriginalName||entry.name;
  if(!/\.gif$/i.test(path))throw Error('Not a GIF');
  const tag=categoryFromPath(path,tags);if(!tag)throw Error('Unknown or missing reaction folder');
  const bytes=await bounded(entry);
  const original=new File([new Uint8Array(bytes)],path.split(/[\\/]/).pop()!,{type:'image/gif'});
  const optimized=await compressReactionGif(original);if(total+optimized.size>MAX_TOTAL)throw Error('Optimized batch exceeds 100 MB');total+=optimized.size;
  items.push({tag,file:optimized,originalSize:original.size});
 }catch(e){issues.push(`${entry.name}: ${e instanceof Error?e.message:String(e)}`);if(total>MAX_TOTAL)break;}}
 return {items,issues};
}
