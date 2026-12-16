import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const exec = promisify(execFile);
const cache = new Map<string, Buffer>();
let busy = 0;
export const VOICE_COOLDOWN_MS = 30000;
export const VOICE_MAX_SECONDS = 10;
export const VOICE_MAX_CHARS = 100;
const lastVoice = new Map<string, number>();
const voiceRequests: number[] = [];
const GROUP_WINDOW = 60000;
const groupVoice = new Map<string, number[]>();
export const voiceEnabled = () => process.env.PIECK_VOICE !== 'off';
export function speechText(text: string): string {
  return Array.from(text.replace(/https?:\/\/\S+/gi,'link').replace(/@\d+/g,'member').replace(/[▎━─*`_~]/g,'').replace(/\p{Extended_Pictographic}/gu,'').replace(/\s+/g,' ').trim()).slice(0,VOICE_MAX_CHARS).join('');
}
export function reserveVoice(user: string, now = Date.now(), group = user, isOwner = false): boolean {
  if (busy >= 2 || (!isOwner && now - (lastVoice.get(user) ?? -Infinity) < VOICE_COOLDOWN_MS)) return false;
  while (voiceRequests.length && now - voiceRequests[0] >= 3600000) voiceRequests.shift();
  const recent = (groupVoice.get(group) || []).filter(t => now - t < GROUP_WINDOW);
  if (voiceRequests.length >= 60 || recent.length >= 4) return false;
  lastVoice.set(user, now); recent.push(now); groupVoice.set(group, recent); voiceRequests.push(now);
  for (const [id,t] of lastVoice) if (now-t >= VOICE_COOLDOWN_MS) lastVoice.delete(id);
  for (const [id,times] of groupVoice) if (!times.some(t=>now-t<GROUP_WINDOW)) groupVoice.delete(id);
  return true;
}
export const EDGE_VOICES = ['en-US-AvaNeural','en-US-AriaNeural','en-US-JennyNeural','en-US-EmmaNeural','en-GB-SoniaNeural','en-GB-LibbyNeural','en-KE-AsiliaNeural','en-NG-EzinneNeural'] as const;
export function resolveVoiceChoice(input: string): string | undefined {
  const value = input.trim().toLowerCase();
  if (/^[1-8]$/.test(value)) return EDGE_VOICES[Number(value)-1];
  return EDGE_VOICES.find(v => v.toLowerCase() === value || v.split('-')[2].replace(/Neural$/, '').toLowerCase() === value);
}
export function currentEdgeVoice(selected?: string): string {
  return (selected && resolveVoiceChoice(selected)) || process.env.PIECK_EDGE_VOICE || 'en-US-AvaNeural';
}
export function voiceSelection(role: string, input: string): { allowed: boolean; voice?: string; reset?: boolean } {
  if (role !== 'owner') return {allowed:false};
  if (input.trim().toLowerCase() === 'default') return {allowed:true,reset:true};
  return {allowed:true,voice:resolveVoiceChoice(input)};
}
export async function synthesizeVoice(input: string, selected?: string): Promise<Buffer> {
  const text=speechText(input); if (!text) throw Error('No speakable text');
  const voice=currentEdgeVoice(selected);
  const rate=process.env.PIECK_EDGE_RATE || '-4%';
  const pitch=process.env.PIECK_EDGE_PITCH || '-2Hz';
  const key=createHash('sha256').update(voice+'\0'+rate+'\0'+pitch+'\0'+text).digest('hex');
  const saved=cache.get(key); if(saved) return saved;
  if (!voiceEnabled() || busy>=2) throw Error('Voice temporarily unavailable');
  busy++;
  let dir: string|undefined;
  try {
    dir=await mkdtemp(join(tmpdir(),'pieck-voice-'));
    let source=join(dir,'speech.mp3'); const output=join(dir,'voice.ogg');
    try {
      const cli=process.env.PIECK_EDGE_TTS_PATH || (existsSync('./.voice-venv/bin/edge-tts')?'./.voice-venv/bin/edge-tts':'edge-tts');
      await exec(cli,['--voice',voice,'--rate='+rate,'--pitch='+pitch,'--text='+text,'--write-media',source],{timeout:20000,maxBuffer:256*1024});
    } catch {
      const token=process.env.GROQ_API_KEY?.trim();
      if (!token || process.env.PIECK_GROQ_TTS_FALLBACK!=='on') throw Error('Edge TTS unavailable');
      const response=await fetch('https://api.groq.com/openai/v1/audio/speech',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({model:'canopylabs/orpheus-v1-english',voice:'hannah',input:text,response_format:'wav'}),signal:AbortSignal.timeout(20000)});
      if(!response.ok) throw Error('Groq speech unavailable');
      const bytes=Buffer.from(await response.arrayBuffer()); if(bytes.length>4*1024*1024)throw Error('Speech too large');
      source=join(dir,'speech.wav'); await writeFile(source,bytes);
    }
    const ffmpeg=process.env.FFMPEG_PATH || (existsSync('./bin/ffmpeg')?'./bin/ffmpeg':'ffmpeg');
    await exec(ffmpeg,['-nostdin','-y','-i',source,'-t',String(VOICE_MAX_SECONDS),'-vn','-ac','1','-ar','48000','-c:a','libopus','-b:a','28k','-application','audio',output],{timeout:10000,maxBuffer:256*1024});
    const data=await readFile(output); if(data.length>40*1024||data.subarray(0,4).toString()!=='OggS')throw Error('Invalid voice note');
    cache.set(key,data); while(cache.size>32)cache.delete(cache.keys().next().value!); return data;
  } finally { busy--; if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{}); }
}

// Only called on an explicit request to process the sender's own recording.
export async function transcribeVoice(bytes: Buffer): Promise<string> {
  const token=process.env.GROQ_API_KEY?.trim();
  if (!token || !bytes.length || bytes.length>1024*1024) throw Error('Transcription unavailable');
  const body=new FormData();
  body.append('file',new Blob([new Uint8Array(bytes)],{type:'audio/ogg'}),'voice.ogg');
  body.append('model','whisper-large-v3-turbo'); body.append('response_format','json');
  const res=await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+token},body,signal:AbortSignal.timeout(20000)});
  if(!res.ok)throw Error('Transcription unavailable');
  const result=await res.json() as {text?:string};
  if(!result.text?.trim())throw Error('No speech detected');
  return result.text.trim().slice(0,500);
}
