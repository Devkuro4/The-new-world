import 'dotenv/config';
import {createHash} from 'node:crypto';
import {stateDelta} from './stateDelta.ts';

const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
export const cloudEnabled = Boolean(url && key);
if (Boolean(url) !== Boolean(key)) throw new Error('Configure both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
const endpoint = `${url}/rest/v1/pieck_storage`;
let observeTraffic:(bytes:number)=>void=()=>{};
export function setStorageTrafficObserver(observer:(bytes:number)=>void){observeTraffic=observer;}
async function request(query: string, method = 'GET', body?: unknown) {
  const serialized=body===undefined?undefined:JSON.stringify(body);
  observeTraffic(Buffer.byteLength(serialized||'')+512);
  const response = await fetch(endpoint + query, {
    method, headers: { apikey: key!, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: serialized, signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Supabase storage ${method} failed (${response.status})`);
  return method === 'GET' ? await response.json() : undefined;
}
export async function readCloud(id: string): Promise<string | null> {
  const rows = await request(`?id=eq.${encodeURIComponent(id)}&select=value`);
  const value=rows[0]?.value??null;
  if(id==='bot-state'){savedSnapshot=value??undefined;storedHash=value===null?undefined:hash(value);}
  return value;
}
export async function writeCloud(id: string, value: string) {
  await request('?on_conflict=id', 'POST', { id, value });
}
export async function deleteCloud(id: string) {
  await request(`?id=eq.${encodeURIComponent(id)}`, 'DELETE');
}
// Serialize snapshots; retain the newest pending snapshot on failure.
let pending: string | undefined;
let running: Promise<void> | undefined;
let retry: ReturnType<typeof setTimeout> | undefined;
let savedSnapshot: string | undefined;
let storedHash:string|undefined;
let deltaUnavailable=false;
const hash=(s:string)=>createHash('md5').update(s,'utf8').digest('hex');
async function saveSnapshot(value:string){
  if(value===savedSnapshot)return;
  if(process.env.PIECK_DELTA_STORAGE==='on'&&!deltaUnavailable&&storedHash&&savedSnapshot){
    const changes=stateDelta(savedSnapshot,value);
    if(!changes.length){savedSnapshot=value;return;}
    const body=JSON.stringify({expected_hash:storedHash,changes});
    if(changes.length<=1000&&Buffer.byteLength(body)<Buffer.byteLength(value)*.8){
      observeTraffic(Buffer.byteLength(body)+512);
      const res=await fetch(`${url}/rest/v1/rpc/pieck_patch_bot_state`,{method:'POST',headers:{apikey:key!,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body,signal:AbortSignal.timeout(15000)});
      if(res.ok){const result=await res.json();if(typeof result?.hash==='string'&&/^[a-f0-9]{32}$/.test(result.hash)){storedHash=result.hash;savedSnapshot=value;return;}
        // Keep original full-snapshot behavior on revision conflict. One active writer is required.
        if(!result?.conflict)throw new Error('Invalid delta RPC result');
        console.warn('Bot state delta conflict; reverting to existing full-snapshot persistence. Check that only one instance is active.');deltaUnavailable=true;
      }else if(res.status===404){deltaUnavailable=true;console.warn('Delta RPC missing; using existing full-snapshot persistence.');}
      else throw new Error(`Bot state delta failed (${res.status})`);
    }
  }
  await writeCloud('bot-state',value);savedSnapshot=value;storedHash=hash(value);
}
let batchTimer: ReturnType<typeof setTimeout> | undefined;
export function queueBotSnapshot(value: string) {
  if (!cloudEnabled) return;
  pending = value;
  if (!running && !retry && !batchTimer) {batchTimer=setTimeout(()=>{batchTimer=undefined;void flushBotSnapshot();},3000);batchTimer.unref();}
}
export function flushBotSnapshot(): Promise<void> {
  if (batchTimer) {clearTimeout(batchTimer);batchTimer=undefined;}
  if (running) return running;
  if (retry) { clearTimeout(retry); retry = undefined; }
  running = (async () => {
    while (pending !== undefined) {
      const value = pending; pending = undefined;
      try { await saveSnapshot(value); }
      catch (error) {
        pending ??= value;
        console.error('Bot state backup failed:', error);
        retry = setTimeout(() => { retry = undefined; void flushBotSnapshot(); }, 5000);
        break;
      }
    }
  })().finally(() => { running = undefined; });
  return running;
}
