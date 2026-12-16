// Shared text inference router; legacy exports retained for existing callers.
export const GROQ_MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b';
export type GroqChatMessage = {role:'user'|'assistant';content:string};
const providers = [
 {id:'groq', key:'GROQ_API_KEY', model:GROQ_MODEL, url:'https://api.groq.com/openai/v1/chat/completions'},
 {id:'gemini', key:'GEMINI_API_KEY', model:process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'},
 {id:'mistral', key:'MISTRAL_API_KEY', model:process.env.MISTRAL_MODEL || 'mistral-small-latest', url:'https://api.mistral.ai/v1/chat/completions'},
] as const;
type Provider = typeof providers[number];
const stats = new Map<string,{until:number;attempts:number;success:number;failures:number;reason:string}>();
function state(id:string){if(!stats.has(id))stats.set(id,{until:0,attempts:0,success:0,failures:0,reason:''});return stats.get(id)!;}
export type AiTier = 'casual' | 'standard' | 'advanced';
export type AiRouterSnapshot = { preferred: string; active?: string; stats: Record<string, ReturnType<typeof state>> };
let active: string|undefined;
let preferred = 'auto';
let onChange: (()=>void)|undefined;
export function setAiPersistence(fn:()=>void){onChange=fn;}
export function aiSnapshot():AiRouterSnapshot{return {preferred,active,stats:Object.fromEntries([...stats].map(([k,v])=>[k,{...v}]))};}
export function restoreAiSnapshot(snapshot?:AiRouterSnapshot){
 stats.clear(); active=undefined; preferred='auto';
 if(!snapshot)return;
 if(providers.some(p=>p.id===snapshot.preferred))preferred=snapshot.preferred;
 if(providers.some(p=>p.id===snapshot.active))active=snapshot.active;
 for(const [id,s] of Object.entries(snapshot.stats||{})){
  if(!providers.some(p=>p.id===id)||!s||![s.until,s.attempts,s.success,s.failures].every(n=>Number.isFinite(n)&&n>=0))continue;
  stats.set(id,{until:s.until,attempts:s.attempts,success:s.success,failures:s.failures,reason:String(s.reason||'').slice(0,100)});
 }
}
function changed(){onChange?.();}
export function classifyAi(prompt:string, quoted=false):AiTier{
 if(/\b(?:court verdict|evaluate both sides|step.by.step|debug|proof|reasoning|compare|analy[sz]e|architecture|algorithm)\b/i.test(prompt)||prompt.length>800)return 'advanced';
 if(quoted||prompt.length>100||/\b(?:explain|why|how|what is|who is|help|calculate|write|translate|summari[sz]e|code|define)\b/i.test(prompt))return 'standard';
 return 'casual';
}
export function compactHistory(history:GroqChatMessage[],tier:AiTier):GroqChatMessage[]{
 const budget=tier==='casual'?1000:tier==='standard'?2400:4800;
 const max=tier==='casual'?4:tier==='standard'?6:8;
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
 if(p.id==='groq')return tier==='casual'?(process.env.GROQ_SMALL_MODEL||p.model):(tier==='advanced'?(process.env.GROQ_ADVANCED_MODEL||'openai/gpt-oss-120b'):p.model);
 if(p.id==='gemini')return tier==='casual'?p.model:(process.env.GEMINI_ADVANCED_MODEL||'gemini-3.8-flash');
 return tier==='advanced'?(process.env.MISTRAL_ADVANCED_MODEL||p.model):p.model;
}
let notice: ((message:string)=>void)|undefined;
export function setAiNotice(fn:typeof notice){notice=fn;}
export function hasGroqKey(){return providers.some(p=>!!process.env[p.key]?.trim());}
export function aiControl(action:string){
 if(action==='auto'||providers.some(p=>p.id===action)){preferred=action;changed();return `AI preference: ${action} (fallback enabled)`;}
 if(!['','status','usage'].includes(action))return 'Use .ai status/usage/auto/groq/gemini/mistral';
 return ['AI engine',`Active: ${active||'none'}`,`Preference: ${preferred}`,...providers.map(p=>{const s=state(p.id);return `${p.id}: ${!process.env[p.key]?.trim()?'not configured':s.until>Date.now()?`cooldown ${Math.ceil((s.until-Date.now())/1000)}s (${s.reason})`:'ready'} | ${s.success}/${s.attempts} successful`;})].join('\n');
}
function cooldown(status:number,retry:string|null){const seconds=Number(retry);const parsed=retry?Date.parse(retry):NaN;const header=retry&&Number.isFinite(seconds)?seconds*1000:Number.isFinite(parsed)?parsed-Date.now():0;return Math.max(header,status===429?60000:[401,402,403,404].includes(status)?3600000:30000);}
export async function askGroqText(prompt:string,systemInstruction:string,history:GroqChatMessage[]=[],tier:AiTier='standard'):Promise<string>{
 const messages=[{role:'system',content:systemInstruction},...compactHistory(history,tier),{role:'user',content:prompt}];
 const order=[...providers].sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
 const failures:string[]=[];const deadline=Date.now()+24000;
 for(const p of order){const key=process.env[p.key]?.trim();const s=state(p.id);if(!key||s.until>Date.now())continue;
 const remaining=deadline-Date.now();if(remaining<500)break;
 s.attempts++;changed();const model=modelFor(p,tier);const budget=tier==='casual'?256:tier==='standard'?768:1536;let status=0;let retry:null|string=null;
 try{
 const body:Record<string,unknown>={model,messages,temperature:0.7,max_tokens:budget};
 if(p.id==='groq'&&/^openai\/gpt-oss/.test(model)){delete body.max_tokens;body.max_completion_tokens=budget;body.reasoning_effort='low';}
 const res=await fetch(p.url,{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(Math.min(7000,remaining))});
 status=res.status;retry=res.headers.get('retry-after');if(!res.ok)throw new Error(`HTTP ${status}`);
 const data=await res.json() as {choices?:{message?:{content?:string}}[]};const out=data.choices?.[0]?.message?.content?.trim();if(!out)throw new Error('empty response');
 s.success++;s.until=0;s.reason='';const previous=active;active=p.id;changed();
 if(previous!==active&&(previous||failures.length||p.id!==providers[0].id)){try{notice?.(`Provider switch: ${previous||'none'} → ${active}\nModel: ${model}\nReason: ${failures.join(', ')||'preferred provider available or previous provider cooling down'}\n${aiControl('status')}`);}catch{}}
 return out;
 }catch{ s.failures++;s.reason=status&&status!==200?`HTTP ${status}`:'timeout or invalid response';s.until=Date.now()+cooldown(status,retry);failures.push(`${p.id}: ${s.reason}`);changed(); }
 }
 throw new Error(`AI service unavailable: ${failures.join(', ')||'all configured providers cooling down or missing keys'}`);
}
