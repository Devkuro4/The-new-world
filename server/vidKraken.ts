import { randomUUID, createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const PLAY_LIMIT = 10_000_000;
const BASE = 'https://vidkraken.com/api/v2';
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
export function vidKrakenConfigured() { return Boolean(process.env.VIDKRAKEN_API_KEY?.trim()); }
function failure(code: string) {
  if (code === 'LIMIT_REACHED') return 'The music provider bandwidth allowance is exhausted.';
  if (code === 'UNAUTHORIZED') return 'The music provider API key is not configured correctly.';
  if (code === 'FILE_TOO_LARGE') return tooLarge;
  if (['COPYRIGHTED_MUSIC','NO_DOWNLOAD_OPT_OUT','DRM_PROTECTED','PAYMENT_REQUIRED','MEMBERS_ONLY','PRIVATE_VIDEO','AGE_RESTRICTED','GEO_RESTRICTED'].includes(code)) return 'This video is restricted or not available for download.';
  if (code === 'TOO_MANY_PENDING' || code === 'RATE_LIMITED') return 'The music provider is busy. Try again later.';
  return 'The music provider could not complete this request.';
}
async function api(route: string, body?: object): Promise<any> {
  const key = process.env.VIDKRAKEN_API_KEY?.trim();
  if (!key) throw new Error('Music downloads are not configured. Ask the bot owner.');
  const idempotency = randomUUID();
  for (let attempt=0; attempt<3; attempt++) {
    let res: Response;
    try {
      res = await fetch(BASE+route, {method:body?'POST':'GET', headers:{Authorization:`Bearer ${key}`, ...(body?{'Content-Type':'application/json','Idempotency-Key':idempotency}:{})}, body:body?JSON.stringify(body):undefined, signal:AbortSignal.timeout(10_000), redirect:'error'});
    } catch {
      if (attempt === 2) throw new Error('Music provider connection failed.');
      await sleep(500*(attempt+1)); continue;
    }
    const data = await res.json().catch(()=>null);
    if (res.ok && data) return data;
    if ([409,429,500,503].includes(res.status) && attempt<2) {
      const retry = Number(res.headers.get('retry-after') || '1');
      if (Number.isFinite(retry) && retry>=0 && retry<=5) { await sleep(Math.max(500,retry*1000)); continue; }
    }
    throw new Error(failure(data?.code || (res.status===401?'UNAUTHORIZED':res.status===403?'LIMIT_REACHED':'')));
  }
  throw new Error('Music provider unavailable.');
}
async function poll(route:string, jobId:unknown, info=false):Promise<any> {
  if (typeof jobId !== 'string' || !jobId) throw new Error('Invalid music provider job.');
  const deadline=Date.now()+ (info?45_000:120_000);
  while(Date.now()<deadline) {
    const job=await api(`${route}/${encodeURIComponent(jobId)}`);
    if (job.status===(info?'success':'COMPLETED')) return job;
    if (job.status===(info?'failed':'FAILED')) throw new Error(failure(job.errorCode||''));
    await sleep(2000);
  }
  throw new Error('Music provider timed out. Please try again later.');
}
export async function videoInfo(url:string):Promise<{title:string;duration:number}> {
  const job=await api('/info',{url});
  const {result}=await poll('/info',job.jobId,true);
  if (typeof result?.title!=='string'||!Number.isFinite(result.duration)||result.duration<=0) throw new Error('Video duration is unavailable.');
  return result;
}
export async function boundedAudio(url:string, reportedSize:number):Promise<Buffer> {
  if (!Number.isSafeInteger(reportedSize)||reportedSize<=0) throw new Error('Audio size is unavailable.');
  if (reportedSize>PLAY_LIMIT) throw new Error(tooLarge);
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password) throw new Error('Invalid download URL.');
  const res=await fetch(u,{signal:AbortSignal.timeout(45_000),redirect:'error'});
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
  const dir=path.join(process.env.DATA_DIR||os.tmpdir(),'vidkraken-cache');
  const file=path.join(dir,createHash('sha256').update(url).digest('hex')+'.m4a');
  try {const st=await fs.stat(file);if(st.size>0&&st.size<=PLAY_LIMIT&&Date.now()-st.mtimeMs<TTL)return await fs.readFile(file);await fs.rm(file,{force:true});}catch{}
  const job=await api('/download',{url,format:'audio-aac'});
  const result=await poll('/download',job.jobId);
  if(result.actualFormat!=='audio-aac') throw new Error('The provider did not return AAC audio.');
  const buf=await boundedAudio(result.downloadUrl,result.fileSize);
  try {
    await fs.mkdir(dir,{recursive:true});const temporary=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temporary,buf);await fs.rename(temporary,file);}finally{await fs.rm(temporary,{force:true});}
    const files=await Promise.all((await fs.readdir(dir)).filter(n=>/^[a-f0-9]{64}\.m4a$/.test(n)).map(async n=>{const p=path.join(dir,n);return {p,s:await fs.stat(p).catch(()=>null)};}));
    let total=files.reduce((v,f)=>v+(f.s?.size||0),0);
    for(const f of files.sort((a,b)=>(a.s?.mtimeMs||0)-(b.s?.mtimeMs||0)))if(f.s&&(total>MAX_CACHE||Date.now()-f.s.mtimeMs>TTL)){await fs.rm(f.p,{force:true});total-=f.s.size;}
  }catch{}
  return buf;
}
export async function getVidKrakenAudio(url:string):Promise<{path?:string;reason?:string}> {
  try {
    const id=youtubeId(url);if(!id)throw new Error('Invalid YouTube link.');url=canonicalYoutube(id);
    let task=running.get(url);
    if(!task){if(running.size>=3)throw new Error('Music downloads are busy. Try again shortly.');task=acquire(url);running.set(url,task);const clear=()=>{if(running.get(url)===task)running.delete(url);};task.then(clear,clear);}
    const buf=await task;
    const delivery=path.join(os.tmpdir(),`vidkraken-${randomUUID()}.m4a`);
    await fs.writeFile(delivery,buf);return {path:delivery};
  }catch(e){return {reason:e instanceof Error?e.message:'Music download failed.'};}
}
