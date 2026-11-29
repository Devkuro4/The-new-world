import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {FLASH_HOST,OPACHI_HOST,flashAudio,opachiAudio,hostedAudio,rapidQuotaSummary} from './rapidAudio.ts';
import {getApifyAudio,musicStats} from './apifyAudio.ts';
import {stateDelta} from './stateDelta.ts';
const root=await fs.mkdtemp(path.join(os.tmpdir(),'pieck-three-'));process.env.DATA_DIR=root;process.env.RAPIDAPI_KEY='rapid-mock';process.env.APIFY_API_TOKEN='apify-mock';
const id='abcdefghijk',url=`https://www.youtube.com/watch?v=${id}`,file='https://media.example.test/file';
let phase='normal',calls=[];const audio=Buffer.from('0000ftypM4A mock payload');
const transfer=async(link,deadline,size)=>{assert.equal(link,file);assert.ok(deadline>Date.now());return audio;};
const json=(data,status=200,headers={})=>Response.json(data,{status,headers});
globalThis.fetch=async(input,opts={})=>{
 const u=new URL(input);calls.push(u.hostname+u.pathname);
 if(u.hostname===FLASH_HOST){assert.equal(opts.headers['X-RapidAPI-Key'],'rapid-mock');assert.equal(opts.headers['X-RapidAPI-Host'],FLASH_HOST);
   if(phase==='fallback')return json({message:'Quota reached'},429);
   if(phase==='restricted')return json({message:'Video is private'},400);
   if(u.pathname.endsWith('/file'))return json({download_url:file,delivery_receipt:'r',file_size_bytes:audio.length});
   if(opts.method==='POST'){assert.ok(opts.headers['Idempotency-Key']);assert.deepEqual(JSON.parse(opts.body),{url,download_type:'audio',output_format:'m4a',audio_quality:'128'});return json({job_id:'job',status:'QUEUED'},202,{'Retry-After':'2','X-RateLimit-Requests-Remaining':'499999'});}
   return json({status:'COMPLETED'});
 }
 if(u.hostname===OPACHI_HOST){assert.equal(opts.headers['X-RapidAPI-Key'],'rapid-mock');if(phase==='fallback')return json({message:'Service maintenance'},503);if(opts.method==='POST'){assert.deepEqual(JSON.parse(opts.body),{id,type:'audio',container:'m4a',acodec:'aac'});return json({uid:'xyz'});}assert.equal(u.searchParams.get('uid'),'xyz');return json({state:'FINISH',downloadUrl:file});}
 if(u.hostname==='api.apify.com'){assert.equal(opts.headers.Authorization,'Bearer apify-mock');if(u.pathname.includes('/acts/'))return json({data:{id:'run',status:'SUCCEEDED',defaultDatasetId:'dataset'}});if(u.pathname.includes('/datasets/'))return json([{status:'Success',videoId:id,audioFormat:'m4a',audioFileUrl:'https://api.apify.com/v2/key-value-stores/store/records/audio',fileSize:audio.length}]);return new Response(audio,{headers:{'content-type':'audio/mp4'}});}
 if(u.hostname==='media.example.test'){assert.ok(!opts.headers?.Authorization&&!opts.headers?.['X-RapidAPI-Key']);return new Response(audio,{headers:{'content-type':'audio/mp4'}});}
 throw Error('Unexpected mock route');
};
try {
 assert.deepEqual(await flashAudio(url,transfer),audio);assert.match(rapidQuotaSummary(FLASH_HOST),/499999/);
 assert.deepEqual(await opachiAudio(id,transfer),audio);
 assert.deepEqual(await hostedAudio(file,Date.now()+1000,audio.length,async()=>true),audio);
 await assert.rejects(hostedAudio(file,Date.now()+1000,10_000_001,async()=>true),/10 MB/);
 await assert.rejects(hostedAudio('https://127.0.0.1/file',Date.now()+1000,12,async()=>true),/Unsafe/);
 phase='restricted';calls=[];const stopped=await getApifyAudio(url);assert.match(stopped.reason,/private/);assert.ok(!calls.some(x=>x.startsWith(OPACHI_HOST)||x.startsWith('api.apify.com')));
 phase='fallback';calls=[];const result=await getApifyAudio(url);assert.ok(result.path,result.reason);assert.deepEqual(await fs.readFile(result.path),audio);await fs.rm(result.path);assert.deepEqual(calls.map(x=>x.split('/')[0]).filter((x,i,a)=>i===0||x!==a[i-1]),[FLASH_HOST,OPACHI_HOST,'api.apify.com']);
 calls=[];const cached=await getApifyAudio(url);assert.ok(cached.path);await fs.rm(cached.path);assert.equal(calls.length,0);assert.match(musicStats(),/Cache hits \(session\): 1/);
 const ops=stateDelta(JSON.stringify({players:{a:{xp:1},b:{xp:5}},cards:[1],old:1}),JSON.stringify({players:{a:{xp:2},b:{xp:5}},cards:[1],new:3}));assert.deepEqual(ops,[{path:['old'],op:'delete'},{path:['players','a','xp'],op:'set',value:2},{path:['new'],op:'set',value:3}]);
 console.log('FlashData, Opachi, restriction stop, fallback, cache, size guard, credential isolation and state delta mocks passed');
}finally{await fs.rm(root,{recursive:true,force:true});}
