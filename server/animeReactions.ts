import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
export const reactions: Record<string, { tag: string; verb: string; target?: boolean }> = {
 animekick:{tag:'kick',verb:'playfully kicked',target:true}, smug:{tag:'smug',verb:'looks smug'}, hug:{tag:'hug',verb:'hugged',target:true}, kiss:{tag:'kiss',verb:'kissed',target:true}, slap:{tag:'slap',verb:'slapped',target:true}, pat:{tag:'pat',verb:'patted',target:true}, poke:{tag:'poke',verb:'poked',target:true}, cuddle:{tag:'cuddle',verb:'cuddled',target:true}, bite:{tag:'bite',verb:'playfully bit',target:true}, highfive:{tag:'highfive',verb:'high-fived',target:true}, wave:{tag:'wave',verb:'waved at',target:true}, lick:{tag:'lick',verb:'playfully licked',target:true}, punch:{tag:'punch',verb:'punched',target:true}, bonk:{tag:'bonk',verb:'bonked',target:true}, tickle:{tag:'tickle',verb:'tickled',target:true}, dance:{tag:'dance',verb:'is dancing'}, sad:{tag:'cry',verb:'is sad'}, cry:{tag:'cry',verb:'is crying'}, smile:{tag:'smile',verb:'is smiling'}, laugh:{tag:'laugh',verb:'is laughing'}, blush:{tag:'blush',verb:'is blushing'}, shrug:{tag:'shrug',verb:'shrugged'},
};
export function mentionsName(text:string,name:string):boolean {
 return [name,'Pieck'].filter(Boolean).some(n=>new RegExp(`(?:^|[^\\p{L}\\p{N}_])${n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^\\p{L}\\p{N}_])`,'iu').test(text));
}
export function mentionLabel(jid:string):string { return '@'+jid.split('@')[0].split(':')[0]; }
const allowedTags = new Set(Object.values(reactions).map(r => r.tag));
const library = process.env.REACTION_LIBRARY_DIR || join(process.cwd(),'assets','reactions');
export const GIF_LIMIT = 600000;
const recent = new Map<string,string[]>();
function choose<T>(tag:string, items:T[], id:(item:T)=>string):T[] {
 const seen=recent.get(tag)||[];
 return [...items].sort(()=>Math.random()-.5).sort((a,b)=>Number(seen.includes(id(a)))-Number(seen.includes(id(b))));
}
function remember(tag:string,id:string) {recent.set(tag,[id,...(recent.get(tag)||[]).filter(x=>x!==id)].slice(0,8));}
// Parse GIF blocks rather than counting image-marker bytes inside compressed data.
export function isAnimatedGif(b:Buffer):boolean {
 if(b.length<14||b.length>GIF_LIMIT||!['GIF87a','GIF89a'].includes(b.subarray(0,6).toString()))return false;
 let i=13,frames=0;
 if(b[10]&128)i+=3*(1<<((b[10]&7)+1));
 const skip=()=>{while(i<b.length){const n=b[i++];if(!n)return true;i+=n;}return false;};
 while(i<b.length){const marker=b[i++];if(marker===0x3b)return frames>=2;
 if(marker===0x21){i++;if(!skip())return false;continue;}
 if(marker!==0x2c||i+9>b.length)return false;const flags=b[i+8];i+=9;if(flags&128)i+=3*(1<<((flags&7)+1));i++;if(!skip())return false;frames++;}
 return false;
}
export async function localReactionAsset(tag:string):Promise<{id:string;gif:Buffer}|undefined> {
 if(!allowedTags.has(tag))return;
 const folder=join(library,tag);let files:string[]=[];
 try{files=(await readdir(folder)).filter(f=>/^[a-zA-Z0-9_-]+\.gif$/i.test(f)).map(f=>join(folder,f));}catch{}
 files.push(join(library,tag+'.gif'));
 for(const file of choose(tag,files,x=>x))try{const st=await stat(file);if(!st.isFile()||st.size>GIF_LIMIT)continue;const gif=await readFile(file);if(!isAnimatedGif(gif))continue;remember(tag,file);return {id:createHash('sha256').update(gif).digest('hex'),gif};}catch{}
}
const supported=new Set(['hug','kiss','slap','pat','poke','cuddle','bite','highfive','wave','lick','bonk','tickle','dance','cry','smile','smug','kick']);
const cooldowns=new Map<string,number>();
async function fetchGif(raw:string):Promise<Buffer>{
 const url=new URL(raw);if(url.protocol!=='https:'||url.hostname!=='i.waifu.pics'||url.username||url.password||url.port||!url.pathname.toLowerCase().endsWith('.gif'))throw Error('Unexpected GIF URL');
 const media=await fetch(url,{signal:AbortSignal.timeout(6000),redirect:'error'});if(!media.ok||!media.body)throw Error(`Reaction media HTTP ${media.status}`);
 if(Number(media.headers.get('content-length'))>GIF_LIMIT){await media.body.cancel();throw Error('GIF exceeds bandwidth budget');}
 const reader=media.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>GIF_LIMIT)throw Error('GIF exceeds bandwidth budget');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const gif=Buffer.concat(chunks);if(!isAnimatedGif(gif))throw Error('Not an animated GIF');return gif;
}
// Only fetch selected assets on demand. No bulk media download or permanent external asset cache.
export async function reactionGif(tag:string):Promise<Buffer>{
 if(!allowedTags.has(tag))throw Error('Unknown reaction');
 const {pickSavedReaction,onlineReactionsAllowed}=await import('./reactionLibrary.ts');
 const local=await pickSavedReaction(tag);if(local)return local;
 if(!onlineReactionsAllowed())throw Error('Online reactions disabled');
 if(!supported.has(tag))throw Error('No configured GIF source for reaction');
 if((cooldowns.get(tag)||0)>Date.now())throw Error('Reaction provider cooling down');
 try{
 const response=await fetch(`https://api.waifu.pics/many/sfw/${tag}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({exclude:[]}),signal:AbortSignal.timeout(5000),redirect:'error'});
 if(!response.ok)throw Error(`Reaction HTTP ${response.status}`);
 const data=await response.json() as {files?:unknown};const candidates=Array.isArray(data.files)?[...new Set(data.files.filter((x):x is string=>typeof x==='string'&&x.toLowerCase().endsWith('.gif')))].slice(0,40):[];
 for(const url of choose(tag,candidates,x=>x).slice(0,3)){try{const gif=await fetchGif(url);remember(tag,url);return gif;}catch{}}
 throw Error('No suitable animated GIF');
 }catch(err){cooldowns.set(tag,Date.now()+300000);throw err;}
}
