import assert from 'node:assert/strict';
import { speechText, reserveVoice, VOICE_MAX_SECONDS } from './pieckVoice.ts';
assert.equal(speechText('▎ **Hello** @123 https://example.com'),'Hello member link');
assert.equal(speechText('a'.repeat(300)).length,100);
assert.equal(VOICE_MAX_SECONDS,10);
assert.equal(reserveVoice('a',1000,'g'),true);
assert.equal(reserveVoice('a',2000,'g'),false);
assert.equal(reserveVoice('b',2000,'g'),true);
assert.equal(reserveVoice('a',31000,'g'),true);
assert.equal(reserveVoice('c',31000,'g'),true);
assert.equal(reserveVoice('d',31000,'g'),false);
assert.equal(reserveVoice('d',62000,'g'),true);
console.log('PASS: voice length, per-user cooldown and group budget');

// Owner bypasses only personal cooldown, never shared budgets.
assert.equal(reserveVoice('owner',70000,'owner-group',true),true);
assert.equal(reserveVoice('owner',70001,'owner-group',true),true);
assert.equal(reserveVoice('owner',70002,'owner-group',true),true);
assert.equal(reserveVoice('owner',70003,'owner-group',true),true);
assert.equal(reserveVoice('owner',70004,'owner-group',true),false);
let accepted=0;
for(let i=0;i<70;i++) if(reserveVoice('owner',80000+i,'hourly-'+i,true)) accepted++;
assert.equal(accepted,51);
assert.equal(reserveVoice('owner',90000,'another-group',true),false);
console.log('PASS: owner bypasses personal cooldown but not shared limits');
