import assert from 'node:assert/strict';
import { broadcastHiddenAnnouncement } from './hiddenAnnouncement.ts';
const events=[];
const targets=['123@s.whatsapp.net','221734560989999@lid','123@s.whatsapp.net'];
await broadcastHiddenAnnouncement('Meeting at 7.\nBring your ideas.', targets, async()=>{events.push('delete');}, async content=>{events.push('send');assert.equal(content.text,'*「 📢 ANNOUNCEMENT 」*\n\n─────────────\n\nMeeting at 7.\nBring your ideas.');assert.deepEqual(content.mentions,targets.slice(0,2));assert.ok(!content.text.includes('@'));});
assert.deepEqual(events,['delete','send']);
await assert.rejects(broadcastHiddenAnnouncement('Hi',targets,async()=>{throw Error('denied');},async()=>{assert.fail('sent despite delete failure');}),/denied/);
await assert.rejects(broadcastHiddenAnnouncement('',targets,async()=>{assert.fail('deleted empty command');},async()=>{}),/Invalid/);
console.log('Hidden announcement: delete first, invisible mentions, duplicate filtering, multiline message and failure handling passed');
