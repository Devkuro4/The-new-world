import assert from 'node:assert/strict';
import {groupMode, modeAllows} from './chatControl.ts';
const modes={'a@g.us':'chat','b@g.us':'off'};
assert.equal(groupMode(modes,'c@g.us'),'full');
assert.equal(groupMode(JSON.parse(JSON.stringify(modes)),'a@g.us'),'chat');
for(const command of ['wild','menu','warn','court','vn','unknown']) assert.equal(modeAllows('chat',command,true),false);
for(const command of ['','askvn','voicechat','gpt']) assert.equal(modeAllows('chat',command,false),true);
assert.equal(modeAllows('off','',true),false);
for(const mode of ['off','chat','full']) for(const command of ['mode','chat']) {assert.equal(modeAllows(mode,command,true),true);assert.equal(modeAllows(mode,command,false),false);}
assert.equal(modeAllows('full','wild',false),true);
console.log('Group mode policy tests passed');
