import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'pieck-budget-'));process.env.DATA_DIR=dir;delete process.env.SUPABASE_URL;delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const hooks=registerHooks({resolve(specifier,context,next){if(specifier==='dotenv/config')return {url:'data:text/javascript,',shortCircuit:true};return next(specifier,context);}});
try{
 const budget=await import('./bandwidth.ts');const refs=await import('./mediaReferences.ts');
 delete process.env.PIECK_BANDWIDTH_GUARD;assert.equal(budget.bandwidthMode(),'Monitoring only');assert.ok(budget.canUpload('audio',6_000_000_000));assert.ok(budget.canUpload('images',6_000_000_000));process.env.PIECK_BANDWIDTH_GUARD='on';assert.equal(budget.bandwidthMode(),'Normal');assert.ok(budget.reserveUpload('audio',1000));
 assert.equal(budget.reserveUpload('audio',2_000_000_000),false);
 budget.countTraffic('images',2_600_000_000);assert.equal(budget.bandwidthMode(),'Reduced image quality');
 budget.countTraffic('other',1_000_000_000);assert.equal(budget.bandwidthMode(),'New audio paused');assert.equal(budget.canUpload('audio'),false);
 budget.countTraffic('other',1_000_000_000);assert.equal(budget.bandwidthMode(),'Text / reference only');assert.equal(budget.canUpload('reactions'),false);
 delete process.env.PIECK_BANDWIDTH_GUARD;assert.equal(budget.bandwidthMode(),'Monitoring only');assert.ok(budget.reserveUpload('audio',1000));assert.ok(budget.reserveUpload('images',1000));assert.ok(budget.reserveUpload('reactions',1000));
 for(let i=0;i<90;i++)assert.equal(budget.reserveApifyRun(),true);assert.equal(budget.reserveApifyRun(),false);
 await budget.flushBandwidth();const saved=JSON.parse(readFileSync(join(dir,'bandwidth.json'),'utf8'));assert.equal(saved.apifyRuns,90);assert.ok(saved.audio>1000);
 const media={mediaKey:Buffer.from('key'),directPath:'/media',caption:'private caption',contextInfo:{quotedMessage:{conversation:'private'}},mimetype:'audio/mp4'};
 refs.saveMediaRef('account1','song:1',media);const ref=await refs.getMediaRef('account1','song:1');assert.ok(ref.mediaKey);assert.equal(ref.contextInfo,undefined);assert.equal(ref.caption,undefined);assert.equal(await refs.getMediaRef('account2','song:1'),undefined);refs.forgetMediaRef('account1','song:1');assert.equal(await refs.getMediaRef('account1','song:1'),undefined);
 console.log('Bandwidth thresholds, per-run reservations, local persistence and media reference isolation mocks passed');
}finally{hooks.deregister();rmSync(dir,{recursive:true,force:true});}
