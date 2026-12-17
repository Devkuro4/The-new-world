// Shared text inference router; legacy exports retained for existing callers.
export const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b';
export type GroqChatMessage = {role:'user'|'assistant';content:string};
const providers = [
 {id:'groq', key:'GROQ_API_KEY', model:GROQ_MODEL, url:'https://api.groq.com/openai/v1/chat/completions'},
 {id:'gemini', key:'GEMINI_API_KEY', model:process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'},
 {id:'mistral', key:'MISTRAL_API_KEY', model:process.env.MISTRAL_MODEL || 'mistral-small-latest', url:'https://api.mistral.ai/v1/chat/completions'},
] as const;
type Provider = typeof providers[number];
const stats = new Map<string,{until:number;attempts:number;success:number;failures:number;reason:string; streak?:number}>();
function state(id:string){if(!stats.has(id))stats.set(id,{until:0,attempts:0,success:0,failures:0,reason:''});return stats.get(id)!;}
export type AiTier = 'casual' | 'standard' | 'advanced';
export type AiRouterSnapshot = { config?: AiSettings; daily?: Record<string, DailyUsage>; preferred: string; active?: string; stats: Record<string, ReturnType<typeof state>> };
const ids = ['groq','gemini','mistral'] as const;
const allowedModels = {groq:['openai/gpt-oss-20b','openai/gpt-oss-120b'],gemini:['gemini-3.5-flash-lite','gemini-3.6-flash','gemini-3.8-flash'],mistral:['mistral-small-latest']};
type AiSettings = { saverMode: "ultra"|"balanced"|"intelligence"; typingIndicator:boolean; models: Record<string,string>; order:string[]; smart:boolean; fallback:boolean; notices:boolean; freeOnly:boolean; dailyLimits:Record<string,number>; tokenLimits:Record<string,number>; outputLimit:number; historyLimit:number; mistralEnabled:boolean };
type DailyUsage = { day:string; requests:number; tokens:number };
const defaults=():AiSettings=>({saverMode:"ultra",typingIndicator:true,models:{groq:'openai/gpt-oss-20b',gemini:'gemini-3.5-flash-lite',mistral:'mistral-small-latest'},order:[...ids],smart:true,fallback:true,notices:true,freeOnly:true,dailyLimits:{groq:100,gemini:50,mistral:20},tokenLimits:{groq:100000,gemini:50000,mistral:20000},outputLimit:768,historyLimit:2400,mistralEnabled:false});
let settings=defaults();let daily:Record<string,DailyUsage>={};
function usage(id:string){const day=new Date().toISOString().slice(0,10);if(daily[id]?.day!==day)daily[id]={day,requests:0,tokens:0};return daily[id];}
function validateSettings(raw:unknown):AiSettings {
 const x=raw as AiSettings; if(!x||typeof x!=='object')throw Error('Invalid settings');
 const d=defaults();
 if(x.saverMode!==undefined){if(!["ultra","balanced","intelligence"].includes(x.saverMode))throw Error("Invalid saver mode");d.saverMode=x.saverMode;}
 if(x.typingIndicator!==undefined){if(typeof x.typingIndicator!=="boolean")throw Error("Invalid typing setting");d.typingIndicator=x.typingIndicator;}
 for(const id of ids){if(!allowedModels[id].includes(x.models?.[id]))throw Error('Unsupported model: '+id);d.models[id]=x.models[id];
 for(const [key,max] of [['dailyLimits',10000],['tokenLimits',10000000]] as const){const n=x[key]?.[id];if(!Number.isInteger(n)||n<0||n>max)throw Error('Invalid budget: '+id);d[key][id]=n;}}
 if(!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(id=>ids.some(i=>i===id)))throw Error('Invalid provider order');d.order=[...x.order];
 for(const k of ['smart','fallback','notices','freeOnly','mistralEnabled'] as const){if(typeof x[k]!=='boolean')throw Error('Invalid '+k);d[k]=x[k];}
 for(const [k,max,min] of [['outputLimit',1536,64],['historyLimit',4800,0]] as const){const n=x[k];if(!Number.isInteger(n)||n<min||n>max)throw Error('Invalid '+k);d[k]=n;}
 if(d.freeOnly&&d.mistralEnabled)throw Error('Mistral is disabled in free-only mode');return d;
}
export function getAiSettings(){return {config:structuredClone(settings),preferred,active,allowedModels,providers:providers.map(p=>({id:p.id,configured:!!process.env[p.key]?.trim(),...state(p.id),daily:{...usage(p.id)}}))};}
export function saveAiSettings(raw:unknown, preference?:unknown){const next=validateSettings(raw);if(preference!==undefined&&preference!=='auto'&&!ids.some(id=>id===preference))throw Error('Invalid preference');settings=next;if(typeof preference==='string')preferred=preference;changed();return getAiSettings();}
function enabled(p:Provider){return p.id!=='mistral'||(!settings.freeOnly&&settings.mistralEnabled);}
let active: string|undefined;
let preferred = 'auto';
let onChange: (()=>void)|undefined;
export function setAiPersistence(fn:()=>void){onChange=fn;}
export function aiSnapshot():AiRouterSnapshot{return {config:structuredClone(settings),daily:structuredClone(daily),preferred,active,stats:Object.fromEntries([...stats].map(([k,v])=>[k,{...v}]))};}
export function restoreAiSnapshot(snapshot?:AiRouterSnapshot){
 stats.clear(); active=undefined; preferred='auto';settings=defaults();daily={};
 if(!snapshot)return;
 try{if(snapshot.config)settings=validateSettings(snapshot.config);}catch{}
 for(const id of ids){const v=snapshot.daily?.[id];if(v&&typeof v.day==='string'&&Number.isFinite(v.requests)&&v.requests>=0&&Number.isFinite(v.tokens)&&v.tokens>=0)daily[id]={...v};}
 if(providers.some(p=>p.id===snapshot.preferred))preferred=snapshot.preferred;
 if(providers.some(p=>p.id===snapshot.active))active=snapshot.active;
 for(const [id,s] of Object.entries(snapshot.stats||{})){
  if(!providers.some(p=>p.id===id)||!s||![s.until,s.attempts,s.success,s.failures].every(n=>Number.isFinite(n)&&n>=0))continue;
  stats.set(id,{until:s.until,attempts:s.attempts,success:s.success,failures:s.failures,reason:String(s.reason||'').slice(0,100),streak:Math.max(0,Math.min(10,Number(s.streak)||0))});
 }
}
function changed(){onChange?.();}
export function ultraSaverEnabled(){return settings.saverMode==="ultra";}
export function typingIndicatorEnabled(){return settings.typingIndicator;}
export function classifyAi(prompt:string, quoted=false):AiTier{
 if(/\b(?:court verdict|evaluate both sides|step.by.step|debug|proof|reasoning|compare|analy[sz]e|architecture|algorithm)\b/i.test(prompt)||prompt.length>800)return 'advanced';
 if(quoted||prompt.length>100||/\b(?:explain|why|how|what is|who is|help|calculate|write|translate|summari[sz]e|code|define)\b/i.test(prompt))return 'standard';
 return 'casual';
}
export function compactHistory(history:GroqChatMessage[],tier:AiTier):GroqChatMessage[]{
 const budget=Math.min(settings.historyLimit,tier==='casual'?(ultraSaverEnabled()?480:settings.saverMode==='intelligence'?1800:1000):tier==='standard'?(ultraSaverEnabled()?1200:settings.saverMode==='intelligence'?3600:2400):4800);
 const max=tier==='casual'?(ultraSaverEnabled()?2:4):tier==='standard'?6:8;
 let remaining=budget;const result:GroqChatMessage[]=[];
 for(const turn of history.slice(-max).reverse()){
  const content=turn.content.trim();if(!content)continue;
  const cap=Math.min(remaining,tier==='casual'?300:800);if(cap<40)break;
  const clipped=content.length>cap?content.slice(0,Math.floor(cap*.65))+' … '+content.slice(-(Math.floor(cap*.35)-3)):content;
  result.unshift({role:turn.role,content:clipped});remaining-=clipped.length;
 }
 if(result[0]?.role==='assistant')result.shift();return result;
}
function modelFor(p:Provider,tier:AiTier){
 if(p.id==='groq'&&settings.smart&&tier==='advanced'&&settings.models.groq==='openai/gpt-oss-20b')return 'openai/gpt-oss-120b';
 return settings.models[p.id];
}
let notice: ((message:string)=>void)|undefined;
export function setAiNotice(fn:typeof notice){notice=fn;}
export function hasGroqKey(){return providers.some(p=>enabled(p)&&!!process.env[p.key]?.trim());}
export function aiControl(action:string){
 if(action==='auto'||providers.some(p=>p.id===action)){preferred=action;changed();return `AI preference: ${action} (fallback enabled)`;}
 if(!['','status','usage'].includes(action))return 'Use .ai status/usage/auto/groq/gemini/mistral';
 return ['AI engine',`Active: ${active||'none'}`,`Preference: ${preferred}`,...providers.map(p=>{const s=state(p.id);return `${p.id}: ${!enabled(p)?'disabled':!process.env[p.key]?.trim()?'not configured':s.until>Date.now()?`cooldown ${Math.ceil((s.until-Date.now())/1000)}s (${s.reason})`:'ready'} | ${s.success}/${s.attempts} successful | today ${usage(p.id).requests}/${settings.dailyLimits[p.id]} requests`;})].join('\n');
}
function cooldown(status:number,retry:string|null,streak:number){const seconds=Number(retry);const parsed=retry?Date.parse(retry):NaN;const header=retry&&Number.isFinite(seconds)?seconds*1000:Number.isFinite(parsed)?parsed-Date.now():0;return Math.max(header,status===429?Math.min(900000,60000*2**Math.max(0,streak-1)):[401,402,403,404].includes(status)?3600000:Math.min(600000,30000*2**Math.max(0,streak-1)));}
export async function askGroqText(prompt:string,systemInstruction:string,history:GroqChatMessage[]=[],tier:AiTier='standard'):Promise<string>{
 const messages=[{role:'system',content:systemInstruction},...compactHistory(history,tier),{role:'user',content:prompt}];
 const ordered=[...providers].sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||settings.order.indexOf(a.id)-settings.order.indexOf(b.id));const order=settings.fallback?ordered:ordered.slice(0,1);
 const failures:string[]=[];const deadline=Date.now()+24000;
 for(const p of order){const key=process.env[p.key]?.trim();const s=state(p.id);if(!key||!enabled(p)||s.until>Date.now())continue; const u=usage(p.id);if(u.requests>=settings.dailyLimits[p.id]||u.tokens>=settings.tokenLimits[p.id])continue;
 const remaining=deadline-Date.now();if(remaining<500)break;
 const model=modelFor(p,tier);const budget=Math.min(settings.outputLimit,tier==='casual'?(ultraSaverEnabled()?192:256):tier==='standard'?(ultraSaverEnabled()?512:768):1536);const estimate=messages.reduce((n,m)=>n+Math.ceil(m.content.length/3)+8,0)+budget;if(u.tokens+estimate>settings.tokenLimits[p.id])continue;u.requests++;u.tokens+=estimate;s.attempts++;changed();let status=0;let retry:null|string=null;
 try{
 const body:Record<string,unknown>={model,messages,temperature:0.7,max_tokens:budget};
 if(p.id==='groq'&&/^openai\/gpt-oss/.test(model)){delete body.max_tokens;body.max_completion_tokens=budget;body.reasoning_effort='low';}
 const res=await fetch(p.url,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(Math.min(7000,remaining))});
 status=res.status;retry=res.headers.get('retry-after');if(!res.ok)throw new Error(`HTTP ${status}`);
 const data=await res.json() as {usage?:{total_tokens?:number};choices?:{message?:{content?:string}}[]};const out=data.choices?.[0]?.message?.content?.trim();if(!out)throw new Error('empty response');
 if(typeof data.usage?.total_tokens==='number'&&Number.isFinite(data.usage.total_tokens)&&data.usage.total_tokens>=0)u.tokens=Math.max(0,u.tokens-estimate+data.usage.total_tokens);const recovered=!!s.reason;s.success++;s.until=0;s.reason='';s.streak=0;const previous=active;active=p.id;changed();
 if(settings.notices&&previous!==active&&(previous||failures.length||p.id!==providers[0].id)){try{notice?.(`Provider switch: ${previous||'none'} → ${active}\nModel: ${model}\nReason: ${failures.join(', ')||'preferred provider available or previous provider cooling down'}\n${aiControl('status')}`);}catch{}}
 if(settings.notices&&recovered){try{notice?.(`Provider recovered: ${p.id}\nModel: ${model}\n${aiControl('status')}`);}catch{}}
 return out;
 }catch{ s.failures++;s.reason=status&&status!==200?`HTTP ${status}`:'timeout or invalid response';s.streak=(s.streak||0)+1;s.until=Date.now()+cooldown(status,retry,s.streak);failures.push(`${p.id}: ${s.reason}`);changed(); }
 }
 throw new Error(`AI service unavailable: ${failures.join(', ')||'all configured providers cooling down or missing keys'}`);
}
