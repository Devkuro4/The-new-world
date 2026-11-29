import {createHash} from 'node:crypto';
import {cloudEnabled,readCloud,writeCloud} from './supabaseStore.ts';
const TTL=12*3600_000;
type Entry={at:number,media:any};
const entries=new Map<string,Entry|null>();
const keyFor=(account:string,id:string)=>'media-ref-'+createHash('sha256').update(account+'\0'+id).digest('hex');
const replacer=(_k:string,v:any)=>v instanceof Uint8Array?{type:'Buffer',data:Array.from(v)}:v;
const reviver=(_k:string,v:any)=>v?.type==='Buffer'&&Array.isArray(v.data)?Buffer.from(v.data):v;
function valid(v:any):v is Entry{return v&&Date.now()-v.at<TTL&&v.at<=Date.now()&&v.media?.mediaKey&&(v.media?.directPath||v.media?.url);}
function remember(k:string,v:Entry|null){if(entries.size>=300&&!entries.has(k))entries.delete(entries.keys().next().value!);entries.set(k,v);}
export async function getMediaRef(account:string,id:string){const k=keyFor(account,id);if(!entries.has(k)&&cloudEnabled){try{const raw=await readCloud(k);remember(k,raw?JSON.parse(raw,reviver):null);}catch{return undefined;}}const entry=entries.get(k);return valid(entry)?entry.media:undefined;}
export function saveMediaRef(account:string,id:string,media:any){if(!media?.mediaKey||!(media.directPath||media.url))return;const clean={...media};delete clean.contextInfo;delete clean.caption;const entry={at:Date.now(),media:clean},k=keyFor(account,id);remember(k,entry);if(cloudEnabled)void writeCloud(k,JSON.stringify(entry,replacer)).catch(()=>{});}
export function forgetMediaRef(account:string,id:string){const k=keyFor(account,id);remember(k,null);if(cloudEnabled)void writeCloud(k,'null').catch(()=>{});}
