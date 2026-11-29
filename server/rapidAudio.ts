import {randomUUID} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
export const FLASH_HOST='youtube-downloader-video-audio-and-shorts-by-flashdata.p.rapidapi.com';
export const OPACHI_HOST='youtube-mp4-mp3-downloader.p.rapidapi.com';
export const LIMIT=10_000_000;
export class AudioError extends Error { terminal:boolean; cooldown:number; constructor(message:string,terminal=false,cooldown=0){super(message);this.terminal=terminal;this.cooldown=cooldown;} }
const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
const key=()=>process.env.RAPIDAPI_KEY?.trim();
export const rapidConfigured=()=>Boolean(key());
export const safeProviderMessage=(v:unknown)=>{let t=typeof v==='string'?v.replace(/[\r\n]/g,' ').replace(/https?:\/\/\S+/g,'[link]'):'';for(const secret of [process.env.RAPIDAPI_KEY,process.env.APIFY_API_TOKEN])if(secret)t=t.split(secret).join('[redacted]');return t.slice(0,180);};
const errorText=safeProviderMessage;
const quotaHeaders=new Map<string,Record<string,string>>();
const quotaObserved=new Map<string,number>();
function ensureQuota(host:string){const h=quotaHeaders.get(host);if(!h)return;const observed=quotaObserved.get(host)||Date.now();for(const [name,val] of Object.entries(h)){if(!name.endsWith("-remaining")||Number(val)>0)continue;const reset=Number(h[name.replace(/-remaining$/, "-reset")]);const until=Number.isFinite(reset)&&reset>0?(reset>1e12?reset:reset>1e9?reset*1000:observed+reset*1000):Date.parse(new Date(observed).toISOString().slice(0,7)+"-01T00:00:00Z")+32*86400000;if(Date.now()<until)throw new AudioError("Observed RapidAPI quota exhausted.",false,Math.min(300000,until-Date.now()));}}
export function rapidQuotaSummary(host:string){const q=quotaHeaders.get(host);return q?Object.entries(q).map(([k,v])=>`${k.replace(/^x-ratelimit-/, '')}: ${v}`).join(', '):'quota headers not observed';}
export function sourceRestricted(v:unknown){return /copyright|private video|video is private|age.restrict|geo.restrict|download.opt.out|removed video|video (?:was|has been) removed|members.only|(?:source|video|content) (?:is )?restricted/i.test(String(v||''));}
async function req(host:string,route:string,deadline:number,body?:object,idempotency?:string){
  const left=deadline-Date.now();if(left<=0)throw new AudioError('Provider timed out.',false,60_000);
  const response=await fetch(`https://${host}${route}`,{method:body?'POST':'GET',headers:{'X-RapidAPI-Key':key()||'','X-RapidAPI-Host':host,...(body?{'Content-Type':'application/json'}:{}),...(idempotency?{'Idempotency-Key':idempotency}:{})},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(Math.min(left,12_000))});
  const latest=quotaHeaders.get(host)||{};response.headers.forEach((v,k)=>{if(/^x-ratelimit-[a-z0-9_-]+-(remaining|limit|reset)$/i.test(k)&&/^\d+(?:\.\d+)?$/.test(v))latest[k]=v;});if(Object.keys(latest).length){quotaHeaders.set(host,latest);quotaObserved.set(host,Date.now());}
  const data=await response.json().catch(()=>null);
  const detail=errorText(data?.message||data?.error?.message||data?.error);
  const after=response.headers.get('retry-after');const retrySeconds=after===null?NaN:Number(after);const retry=Number.isFinite(retrySeconds)?retrySeconds*1000:after?Date.parse(after)-Date.now():2500;
  if(!response.ok){const restricted=sourceRestricted(detail);throw new AudioError(`HTTP ${response.status}${detail?`: ${detail}`:''}`,restricted,[401,403,429].includes(response.status)?300_000:60_000);}
  if(!data)throw new AudioError('Invalid JSON response.');
  return {data,retry:Math.max(2000,Number.isFinite(retry)?retry:2500)};
}
function identifier(v:unknown){if(typeof v!=='string'||!v||v.length>250)throw new AudioError('Missing provider job ID.');return encodeURIComponent(v);}
function checkJob(data:any){const detail=errorText(data?.error?.message||data?.error||data?.message);const state=String(data?.status||data?.state||'').toUpperCase();if(['FAILED','ERROR','EXPIRED','CANCELLED','CANCELED','TIMED_OUT','TIMED-OUT'].includes(state))throw new AudioError(detail||`Job ${state.toLowerCase()}.`,sourceRestricted(detail));return state;}
async function pollDelay(ms:number,deadline:number){if(Date.now()+ms>=deadline)throw new AudioError('Provider processing timed out.',false,60_000);await wait(ms);}
// Hosted file links are provider-supplied, never user-supplied. Refuse private or local destinations and redirects; never forward API credentials.
function publicIp(ip:string){if(isIP(ip)===4){const [a,b]=ip.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19));}return isIP(ip)===6&&/^[23]/i.test(ip)&&!/^2001:db8:/i.test(ip);}
export async function hostedAudio(url:string,deadline:number,reported?:number,verifyHost=async(host:string)=>{const ips=await lookup(host,{all:true});return ips.length>0&&ips.every(i=>publicIp(i.address));}):Promise<Buffer>{
  if(reported!==undefined&&Number.isFinite(reported)&&reported>LIMIT)throw new AudioError('Audio exceeds the 10 MB limit.',true);
  const u=new URL(url);if(u.protocol!=='https:'||u.port||u.username||u.password||isIP(u.hostname)||!await verifyHost(u.hostname))throw new AudioError('Unsafe hosted file URL.');
  const left=deadline-Date.now();if(left<=0)throw new AudioError('File transfer timed out.');
  const res=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(Math.min(25_000,left))});
  if(!res.ok||!res.body)throw new AudioError(`Hosted file transfer failed (HTTP ${res.status}).`);
  const len=Number(res.headers.get('content-length')||0),type=res.headers.get('content-type')||'';
  if(len>LIMIT||type&&!/^(audio\/|video\/mp4|application\/octet-stream)/i.test(type)){await res.body.cancel();throw new AudioError(len>LIMIT?'Audio exceeds the 10 MB limit.':'Hosted file is not audio.',len>LIMIT);}
  const reader=res.body.getReader();const chunks:Buffer[]=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>LIMIT){await reader.cancel();throw new AudioError('Audio exceeds the 10 MB limit.',true);}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const buf=Buffer.concat(chunks,size);if(size<12||buf.toString('ascii',4,8)!=='ftyp')throw new AudioError('Provider did not return valid M4A audio.');return buf;
}
export async function flashAudio(url:string,transfer=hostedAudio,overall=Date.now()+50_000){
  ensureQuota(FLASH_HOST);
  const deadline=Math.min(overall,Date.now()+35_000);const root='/rapidapi/youtube-download/jobs';
  const started=await req(FLASH_HOST,root,deadline,{url,download_type:'audio',output_format:'m4a',audio_quality:'128'},randomUUID());
  let job=started.data?.data||started.data;const id=identifier(job.id||job.job_id||job.jobId||job.task_id);let retry=started.retry;
  while(!['COMPLETED','SUCCEEDED','SUCCESS','FINISH','FINISHED','READY'].includes(checkJob(job))){await pollDelay(retry,deadline);const r=await req(FLASH_HOST,`${root}/${id}`,deadline);job=r.data?.data||r.data;retry=r.retry;}
  const result=await req(FLASH_HOST,`${root}/${id}/file`,deadline);const file=result.data?.data||result.data;
  if(typeof file.download_url!=='string')throw new AudioError('Missing FlashData download link.');
  // Do not recollect a charged first link on ambiguous failure. A future refresh would require its delivery_receipt.
  return transfer(file.download_url,Math.min(overall,Date.now()+20_000),Number(file.file_size_bytes??file.file_size??file.size_bytes??0)||undefined);
}
export async function opachiAudio(id:string,transfer=hostedAudio,overall=Date.now()+45_000){
  ensureQuota(OPACHI_HOST);
  const deadline=Math.min(overall,Date.now()+30_000);const root='/api/v2/request';
  const started=await req(OPACHI_HOST,root,deadline,{id,type:'audio',container:'m4a',acodec:'aac'});let job=started.data?.data||started.data;const uid=identifier(job.uid);let retry=started.retry;
  while(checkJob(job)!=='FINISH'){await pollDelay(retry,deadline);const r=await req(OPACHI_HOST,`${root}/status?uid=${uid}`,deadline);job=r.data?.data||r.data;retry=r.retry;}
  if(typeof job.downloadUrl!=='string')throw new AudioError('Missing Opachi download link.');return transfer(job.downloadUrl,Math.min(overall,Date.now()+20_000));
}
