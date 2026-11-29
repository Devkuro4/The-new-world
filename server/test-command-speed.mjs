import assert from 'node:assert/strict';
import {coalescedSave} from './coalescedSave.ts';
let writes=0, version=0, persisted=0, release;
const gate=new Promise(r=>release=r);
const save=coalescedSave(async()=>{const snapshot=version; writes++; if(writes===1)await gate; persisted=snapshot;});
version=1;const first=save();await Promise.resolve();assert.equal(writes,1);
version=2;const next=Array.from({length:50},()=>save());release();await first;await Promise.all(next);assert.equal(writes,2);assert.equal(persisted,2);
let fail=true;const retry=coalescedSave(async()=>{if(fail)throw Error('disk');});await assert.rejects(retry(),/disk/);fail=false;await retry();
console.log('PASS: durable save coalescing, in-flight update preservation, failure propagation and recovery');
