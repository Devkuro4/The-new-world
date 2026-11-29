import { randomUUID, createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const PLAY_LIMIT = 10_000_000;
const BASE = 'https://api.apify.com/v2';
const ACTOR = 'lurkapi~youtube-to-mp3-audio-downloader';
const TTL = 24 * 3600_000;
const MAX_CACHE = 100_000_000;
const running = new Map<string, Promise<Buffer>>();
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const tooLarge = 'This audio exceeds the 10 MB limit. Please choose a shorter version.';
export function youtubeId(input: string): string | undefined {
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return;
    const h = u.hostname.toLowerCase();
    const id = h === 'youtu.be' ? u.pathname.split('/')[1] : ['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(h) ? (u.pathname === '/watch' ? u.searchParams.get('v') : /^\/(shorts|live|embed)\//.test(u.pathname) ? u.pathname.split('/')[2] : null) : null;
    return id && /^[\w-]{11}$/.test(id) ? id : undefined;
  } catch { return; }
}
export const canonicalYoutube = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export function apifyConfigured() { return Boolean(process.env.APIFY_API_TOKEN?.trim()); }
async function api(route: string, body?: object): Promise<any> {
  const key = process.env.APIFY_API_TOKEN?.trim();
  if (!key) throw new Error('Music downloads are not configured. Ask the bot owner.');
  const res = await fetch(BASE+route, {method:body?'POST':'GET', headers:{Authorization:`Bearer ${key}`, ...(body?{'Content-Type':'application/json'}:{})}, body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(15_000), redirect:'error'});
  if (!res.ok) throw new Error(res.status===401?'Apify token is invalid.':res.status===402||res.status===403?'Apify allowance exhausted or access denied.':res.status===429?'Apify is busy. Try again later.':'Apify request failed.');
  return res.json();
}
async function actorAudio(url:string):Promise<any> {
  // Do not retry paid POSTs automatically: ambiguous failures can create duplicate runs.
  const started=await api(`/acts/${ACTOR}/runs?timeout=120&maxTotalChargeUsd=0.05`,{videoUrls:[url],audioFormat:'m4a',audioBitrate:'128k',maxVideosPerUrl:1,embedMetadata:false});
  const id=started?.data?.id;
  if(typeof id!=='string'||!id)throw new Error('Invalid Apify run.');
  const deadline=Date.now()+130_000;
  let run=started.data;
  while(Date.now()<deadline){
    if(run.status==='SUCCEEDED'){
      if(typeof run.defaultDatasetId!=='string')throw new Error('Missing Apify dataset.');
      const rows=await api(`/datasets/${encodeURIComponent(run.defaultDatasetId)}/items?clean=true&limit=1`);
      const row=rows?.[0];
      if(row?.status!=='Success'||row.videoId!==youtubeId(url)||row.audioFormat!=='m4a')throw new Error('Audio unavailable or restricted.');
      return row;
    }
    if(['FAILED','ABORTED','TIMED-OUT'].includes(run.status))throw new Error('Apify could not complete this download.');
    await sleep(2500);run=(await api(`/actor-runs/${encodeURIComponent(id)}`)).data;
  }
  throw new Error('Apify download timed out.');
}
export async function boundedAudio(url:string, reportedSize:number):Promise<Buffer> {
  if (!Number.isSafeInteger(reportedSize)||reportedSize<=0) throw new Error('Audio size is unavailable.');
  if (reportedSize>PLAY_LIMIT) throw new Error(tooLarge);
  const u=new URL(url);
  if(u.protocol!=='https:'||u.hostname!=='api.apify.com'||u.port||u.username||u.password||!/^\/v2\/key-value-stores\/[^/]+\/records\/[^/]+$/.test(u.pathname)) throw new Error('Invalid download URL.');
  const res=await fetch(u,{headers:{Authorization:`Bearer ${process.env.APIFY_API_TOKEN?.trim()||''}`},signal:AbortSignal.timeout(45_000),redirect:'error'});
  if(!res.ok||!res.body) throw new Error('Audio transfer failed.');
  const length=Number(res.headers.get('content-length')||0);
  if(length>PLAY_LIMIT){await res.body.cancel();throw new Error(tooLarge);}
  const type=res.headers.get('content-type')||'';
  if(type && !/^(audio\/|video\/mp4|application\/octet-stream)/i.test(type)){await res.body.cancel();throw new Error('Invalid audio response.');}
  const reader=res.body.getReader();const chunks:Buffer[]=[];let total=0;
  try { while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>PLAY_LIMIT){await reader.cancel();throw new Error(tooLarge);}chunks.push(Buffer.from(value));} }
  finally {reader.releaseLock();}
  if(!total)throw new Error('Empty audio response.');
  return Buffer.concat(chunks,total);
}
async function acquire(url:string):Promise<Buffer> {
  const dir=path.join(process.env.DATA_DIR||os.tmpdir(),'apify-audio-cache');
  const file=path.join(dir,createHash('sha256').update(url).digest('hex')+'.m4a');
  try {const st=await fs.stat(file);if(st.size>0&&st.size<=PLAY_LIMIT&&Date.now()-st.mtimeMs<TTL)return await fs.readFile(file);await fs.rm(file,{force:true});}catch{}
  const result=await actorAudio(url);
  const buf=await boundedAudio(result.audioFileUrl,result.fileSize);
  try {
    await fs.mkdir(dir,{recursive:true});const temporary=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temporary,buf);await fs.rename(temporary,file);}finally{await fs.rm(temporary,{force:true});}
    const files=await Promise.all((await fs.readdir(dir)).filter(n=>/^[a-f0-9]{64}\.m4a$/.test(n)).map(async n=>{const p=path.join(dir,n);return {p,s:await fs.stat(p).catch(()=>null)};}));
    let total=files.reduce((v,f)=>v+(f.s?.size||0),0);
    for(const f of files.sort((a,b)=>(a.s?.mtimeMs||0)-(b.s?.mtimeMs||0)))if(f.s&&(total>MAX_CACHE||Date.now()-f.s.mtimeMs>TTL)){await fs.rm(f.p,{force:true});total-=f.s.size;}
  }catch{}
  return buf;
}
export async function getApifyAudio(url:string):Promise<{path?:string;reason?:string}> {
  try {
    const id=youtubeId(url);if(!id)throw new Error('Invalid YouTube link.');url=canonicalYoutube(id);
    let task=running.get(url);
    if(!task){if(running.size>=3)throw new Error('Music downloads are busy. Try again shortly.');task=acquire(url);running.set(url,task);const clear=()=>{if(running.get(url)===task)running.delete(url);};task.then(clear,clear);}
    const buf=await task;
    const delivery=path.join(os.tmpdir(),`apify-${randomUUID()}.m4a`);
    await fs.writeFile(delivery,buf);return {path:delivery};
  }catch(e){return {reason:e instanceof Error?e.message:'Music download failed.'};}
}
