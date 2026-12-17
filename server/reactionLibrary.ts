import { readFile, writeFile, mkdir, rename, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { cloudEnabled, readCloud, writeCloud } from './supabaseStore.ts';
import { isAnimatedGif, GIF_LIMIT, reactions } from './animeReactions.ts';
const root=process.env.REACTION_LIBRARY_DIR || join(process.cwd(),'assets','reactions');
const tags=[...new Set(Object.values(reactions).map(r=>r.tag))].sort();
const key='reaction-library-index-v1';
type Entry={id:string;tag:string;name:string;size:number;enabled:boolean};
type Index={online:boolean;entries:Entry[];disabled:string[]};
let index:Index={online:true,entries:[],disabled:[]};
let queue:Promise<unknown>=Promise.resolve();
const dir=join(root,'.managed');
const validId=(id:string)=>/^[a-f0-9]{64}$/.test(id);
const validTag=(tag:string)=>tags.includes(tag);
const storageId=(tag:string,id:string)=>`${tag}-${id}`;
const assetKey=(tag:string,id:string)=>`reaction-gif-v1:${storageId(tag,id)}`;
async function save(next:Index){if(cloudEnabled)await writeCloud(key,JSON.stringify(next));else{await mkdir(dir,{recursive:true});await writeFile(join(dir,'index.tmp'),JSON.stringify(next));await rename(join(dir,'index.tmp'),join(dir,'index.json'));}index=next;}
function serial<T>(fn:()=>Promise<T>):Promise<T>{const p=queue.then(fn);queue=p.catch(()=>{});return p;}
export async function restoreReactionLibrary(){const raw=cloudEnabled?await readCloud(key):await readFile(join(dir,'index.json'),'utf8').catch(()=>null);if(raw){const x=JSON.parse(raw);if(Array.isArray(x.entries)&&Array.isArray(x.disabled)&&typeof x.online==='boolean')index=x;}}
export function onlineReactionsAllowed(){return index.online;}
async function bundled(tag:string):Promise<Entry[]>{let files:string[]=[];try{files=(await readdir(join(root,tag))).filter(f=>/^[a-zA-Z0-9_-]+\.gif$/i.test(f)).map(f=>join(root,tag,f));}catch{}files.push(join(root,tag+'.gif'));const entries:Entry[]=[];for(const file of files){try{const gif=await readFile(file);if(!isAnimatedGif(gif))continue;const id=createHash('sha256').update(gif).digest('hex');entries.push({id,tag,name:file.split(/[\\/]/).pop()!,size:gif.length,enabled:!index.disabled.includes(storageId(tag,id))});}catch{}}return entries;}
export async function listReactionLibrary(tag:string){if(!validTag(tag))throw Error('Invalid reaction category');const managed=index.entries.filter(e=>e.tag===tag);const entries=[...managed,...(await bundled(tag)).filter(e=>!managed.some(m=>m.id===e.id))];return {tags,online:index.online,entries,counts:Object.fromEntries(tags.map(t=>[t,index.entries.filter(e=>e.tag===t&&e.enabled).length])),managedBytes:index.entries.reduce((n,e)=>n+e.size,0)};}
export async function getReactionAsset(tag:string,id:string):Promise<Buffer>{if(!validTag(tag)||!validId(id))throw Error('Invalid reaction ID');if(index.entries.some(e=>e.tag===tag&&e.id===id)){const raw=cloudEnabled?await readCloud(assetKey(tag,id)):await readFile(join(dir,storageId(tag,id)+'.gif')).catch(()=>null);if(!raw)throw Error('Missing GIF');const gif=typeof raw==='string'?Buffer.from(raw,'base64'):raw;if(!isAnimatedGif(gif))throw Error('Invalid stored GIF');return gif;}const entry=(await bundled(tag)).find(e=>e.id===id);if(!entry)throw Error('GIF not found');for(const path of [join(root,tag,entry.name),join(root,tag+'.gif')]){try{const gif=await readFile(path);if(createHash('sha256').update(gif).digest('hex')===id&&isAnimatedGif(gif))return gif;}catch{}}throw Error('GIF not found');}
export function addReactionAsset(tag:string,name:string,gif:Buffer){return serial(async()=>{if(!validTag(tag)||!isAnimatedGif(gif)||gif.length>GIF_LIMIT)throw Error('Upload an animated GIF under 600 KB');const id=createHash('sha256').update(gif).digest('hex');if(index.entries.some(e=>e.tag===tag&&e.id===id)||(await bundled(tag)).some(e=>e.id===id))return {duplicate:true}; if(index.entries.length>=300||index.entries.reduce((n,e)=>n+e.size,0)+gif.length>100_000_000)throw Error('Library storage limit reached');if(cloudEnabled)await writeCloud(assetKey(tag,id),gif.toString('base64'));else{await mkdir(dir,{recursive:true});await writeFile(join(dir,storageId(tag,id)+'.gif'),gif);}await save({...index,entries:[...index.entries,{id,tag,name:name.slice(0,100),size:gif.length,enabled:true}],disabled:index.disabled.filter(x=>x!==storageId(tag,id))});return {duplicate:false};});}
export function setReactionEnabled(tag:string,id:string,enabled:boolean){return serial(async()=>{if(!validTag(tag)||!validId(id))throw Error('Invalid reaction ID');if(!(await listReactionLibrary(tag)).entries.some(e=>e.id===id))throw Error('GIF not found');const k=storageId(tag,id);await save({...index,entries:index.entries.map(e=>e.tag===tag&&e.id===id?{...e,enabled}:e),disabled:enabled?index.disabled.filter(x=>x!==k):[...new Set([...index.disabled,k])]});});}
export function setOnlineReactions(online:boolean){return serial(()=>save({...index,online}));}
const recent=new Map<string,string[]>();
export async function pickSavedReaction(tag:string){const {entries}=await listReactionLibrary(tag);const seen=recent.get(tag)||[];const items=entries.filter(e=>e.enabled).map(e=>({e,r:Math.random()})).sort((a,b)=>Number(seen.includes(a.e.id))-Number(seen.includes(b.e.id))||a.r-b.r);for(const {e} of items){try{const gif=await getReactionAsset(tag,e.id);recent.set(tag,[e.id,...seen.filter(x=>x!==e.id)].slice(0,8));return gif;}catch{}}return undefined;}
