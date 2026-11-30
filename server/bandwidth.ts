import fs from 'node:fs';
import path from 'node:path';
import {cloudEnabled,readCloud,writeCloud,setStorageTrafficObserver} from './supabaseStore.ts';
const MB=1_000_000;
export type Bucket='audio'|'images'|'reactions'|'database'|'other';
const limits:Record<Bucket,number>={audio:2000*MB,images:1000*MB,reactions:1000*MB,database:500*MB,other:500*MB};
const totalLimit=5000*MB, mediaStop=4500*MB;
const month=()=>new Date().toISOString().slice(0,7);
const empty=()=>({month:month(),audio:0,images:0,reactions:0,database:0,other:0,apifyRuns:0});
type Ledger=ReturnType<typeof empty>;
const file=()=>path.resolve(process.env.DATA_DIR||'./data','bandwidth.json');
function normalize(v:any):Ledger{const out=empty();if(v?.month===out.month){for(const k of Object.keys(limits) as Bucket[])if(Number.isFinite(v[k])&&v[k]>=0)out[k]=Math.floor(v[k]);if(Number.isFinite(v.apifyRuns)&&v.apifyRuns>=0)out.apifyRuns=Math.floor(v.apifyRuns);}return out;}
function readLocal(){try{return normalize(JSON.parse(fs.readFileSync(file(),'utf8')));}catch{return empty();}}
let ledger=readLocal(), timer:ReturnType<typeof setTimeout>|undefined, pending=false, writing:Promise<void>|undefined;
function current(){if(ledger.month!==month())ledger=empty();return ledger;}
function baseline(){return process.env.RENDER_BANDWIDTH_BASELINE_MONTH===month()?Math.max(0,Number(process.env.RENDER_BANDWIDTH_BASELINE_MB)||0)*MB:0;}
function total(){const v=current();return baseline()+Object.keys(limits).reduce((sum,k)=>sum+v[k as Bucket],0);}
function saveLocal(){try{const f=file();fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f+'.tmp',JSON.stringify(current()));fs.renameSync(f+'.tmp',f);}catch(e){console.warn('[Bandwidth] local save failed');}}
export async function restoreBandwidth(){if(cloudEnabled){const v=await readCloud('bandwidth-'+month());if(v){const remote=normalize(JSON.parse(v)),local=current();for(const k of Object.keys(limits) as Bucket[])local[k]=Math.max(local[k],remote[k]);local.apifyRuns=Math.max(local.apifyRuns,remote.apifyRuns);}}saveLocal();}
export async function flushBandwidth():Promise<void>{if(timer)clearTimeout(timer);timer=undefined;saveLocal();if(!cloudEnabled||!pending)return;if(writing){await writing;return flushBandwidth();}pending=false;const snapshot=JSON.stringify(current());const id='bandwidth-'+current().month;writing=writeCloud(id,snapshot).catch(()=>{pending=true;console.warn('[Bandwidth] cloud backup failed');}).finally(()=>{writing=undefined;});await writing;}
function schedule(){pending=true;if(!timer){timer=setTimeout(()=>{timer=undefined;void flushBandwidth();},15_000);timer.unref();}}
export function countTraffic(bucket:Bucket,bytes:number){if(!Number.isFinite(bytes)||bytes<=0)return;current()[bucket]+=Math.ceil(bytes);if(bucket!=='database'){schedule();if(bucket!=='other')saveLocal();}}
// Storage accounting excludes HTTP/TLS overhead; avoid backup loops from accounting for a backup itself.
setStorageTrafficObserver(bytes=>countTraffic('database',bytes));
export function bandwidthGuardEnabled(){return process.env.PIECK_BANDWIDTH_GUARD?.trim().toLowerCase()==='on';}
export function canUpload(bucket:'audio'|'images'|'reactions',bytes=0){return !bandwidthGuardEnabled()||(total()+bytes<mediaStop&&current()[bucket]+bytes<limits[bucket]&&!(bucket==='audio'&&total()>=3500*MB));}
export function reserveUpload(bucket:'audio'|'images'|'reactions',bytes:number){const estimated=Math.ceil(bytes*1.05+2048);if(!canUpload(bucket,estimated))return false;countTraffic(bucket,estimated);return true;}
export function bandwidthMode(){if(!bandwidthGuardEnabled())return 'Monitoring only';const x=total()/totalLimit;return x>=.9?'Text / reference only':x>=.7?'New audio paused':x>=.5?'Reduced image quality':'Normal';}
export function reserveApifyRun(){const v=current();if(v.apifyRuns>=90)return false;v.apifyRuns++;saveLocal();schedule();return true;}
export function bandwidthReport(){const v=current(),t=total(),mb=(n:number)=>(n/MB).toFixed(1);return `Period: ${v.month} (UTC)\nEstimated used: ${mb(t)} / 5000 MB (${(t/totalLimit*100).toFixed(1)}%)\nEstimated remaining: ${mb(Math.max(0,totalLimit-t))} MB\n\nAudio: ${mb(v.audio)} / 2000 MB\nImages: ${mb(v.images)} / 1000 MB\nVideo / GIF: ${mb(v.reactions)} / 1000 MB\nDatabase: ${mb(v.database)} MB\nOther messages: ${mb(v.other)} MB\nBaseline: ${mb(baseline())} MB\n\nMode: ${bandwidthMode()}\nApify reserved: $${(v.apifyRuns*.05).toFixed(2)} / $4.50 (conservative per-run estimate)\nEstimates only; check Render billing for actual workspace usage.`;}
