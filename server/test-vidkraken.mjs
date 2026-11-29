import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PLAY_LIMIT, boundedAudio, getVidKrakenAudio, youtubeId, videoInfo } from './vidKraken.ts';
const root=await fs.mkdtemp(path.join(os.tmpdir(),'vk-test-'));process.env.DATA_DIR=root;process.env.VIDKRAKEN_API_KEY='test-key';
const url='https://www.youtube.com/watch?v=abcdefghijk';
assert.equal(youtubeId('https://youtu.be/abcdefghijk?t=3'),'abcdefghijk');assert.equal(youtubeId('https://youtube.com.evil.test/watch?v=abcdefghijk'),undefined);
let submits=0, transfers=0, mode='ok';
globalThis.fetch=async (u,opt)=>{
 const s=String(u);
 if(s.endsWith('/info/info'))return Response.json({status:'success',result:{title:'Test',duration:120}});
 if(s.endsWith('/info'))return Response.json({jobId:'info'});
 if(s.endsWith('/download')){submits++;assert.equal(opt.headers.Authorization,'Bearer test-key');assert.ok(opt.headers['Idempotency-Key']);assert.equal(JSON.parse(opt.body).format,'audio-aac');return Response.json({jobId:'a'});}
 if(s.endsWith('/download/a'))return Response.json(mode==='restricted'?{status:'FAILED',errorCode:'COPYRIGHTED_MUSIC'}:{status:'COMPLETED',actualFormat:'audio-aac',downloadUrl:'https://cdn.example.test/a',fileSize:mode==='large'?PLAY_LIMIT+1:4});
 transfers++;assert.equal(opt.headers,undefined);return new Response(mode==='streamlarge'?new Uint8Array(PLAY_LIMIT+1):new Uint8Array([1,2,3,4]),{headers:{'content-type':'audio/mp4'}});
};
try{
 assert.equal((await videoInfo(url)).duration,120);
 const [a,b]=await Promise.all([getVidKrakenAudio(url),getVidKrakenAudio('https://youtu.be/abcdefghijk')]);assert.ok(a.path&&b.path);assert.notEqual(a.path,b.path);assert.equal(submits,1);assert.equal(transfers,1);await fs.rm(a.path);await fs.rm(b.path);
 const c=await getVidKrakenAudio(url);assert.ok(c.path);await fs.rm(c.path);assert.equal(submits,1);
 mode='large';const large=await getVidKrakenAudio('https://youtu.be/abcdefghij2');assert.match(large.reason,/10 MB/);assert.equal(transfers,1);
 mode='streamlarge';await assert.rejects(boundedAudio('https://cdn.example.test/a',4),/10 MB/);
 mode='restricted';assert.match((await getVidKrakenAudio('https://youtu.be/abcdefghij3')).reason,/restricted/);assert.equal(transfers,2);
 console.log('Vid Kraken: canonical links, metadata, coalescing, caching, limits and restricted content passed');
}finally{await fs.rm(root,{recursive:true,force:true});}
