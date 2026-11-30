import assert from 'node:assert/strict';
import {compactPreviewContent, compactPreviewProtocol, sendCompactOrImage} from './compactPreview.ts';
const env={RENDER_EXTERNAL_URL:'https://pieck.example.com'};
const thumb=Buffer.alloc(5331); thumb.set([0xff,0xd8,0xff]);
const reply=(name, extra={})=>({text:'Balance',handler:'Economy',thumbnail:{title:`.${name} · Economy`,category:'Economy',thumbKey:'economy'},...extra});
for(const name of ['bal','balance','bank','daily','work','orbs','ebal']) {
 const out=compactPreviewContent(reply(name),'Full text',thumb,['1@s.whatsapp.net'],env);
 assert.equal(out.text,'Full text');assert.equal(out.contextInfo.externalAdReply.sourceUrl,`https://pieck.example.com/pieck?cmd=${name}`);assert.equal(out.mentions.length,1);
}
for(const name of ['p','profile','menu','deck','battledeck','ci','cb','pvp','wild','tower','play','lb','rich','richg'])assert.equal(compactPreviewContent(reply(name),'x',thumb,[],env),undefined);
for(const extra of [{imageUrl:'/assets/pieck.jpg'},{imageBuffer:thumb},{reactionTag:'hug'},{status:'error'},{status:'blocked'},{startPendingMedia:()=>{}}])assert.equal(compactPreviewContent(reply('bal',extra),'x',thumb,[],env),undefined);
assert.equal(compactPreviewContent(reply('bal'),'x',thumb,[],{}),undefined);
assert.equal(compactPreviewContent(reply('bal'),'x',thumb,[],{...env,LINK_THUMBNAILS:'off'}),undefined);
assert.equal(compactPreviewContent(reply('bal'),'x',Buffer.alloc(10001),[],env),undefined);
const preview=compactPreviewContent(reply('bal'),'x',thumb,[],env);
assert.equal(await sendCompactOrImage(preview,async()=> 'preview',async()=>{throw Error('unexpected fallback')}),'preview');
assert.equal(await sendCompactOrImage(preview,async()=>{throw Error('reject')},async()=> 'image'),'image');
assert.equal(await sendCompactOrImage(undefined,async()=>{throw Error('unexpected preview')},async()=> 'image'),'image');
console.log('Compact economy preview tests passed');

assert.equal(compactPreviewContent(reply('bal'),'x',Buffer.alloc(20),[],env),undefined);
assert.deepEqual(compactPreviewProtocol(preview).extendedTextMessage.contextInfo,preview.contextInfo);
const mentioned=compactPreviewContent(reply('bal'),'x',thumb,['1@s.whatsapp.net'],env);
assert.deepEqual(compactPreviewProtocol(mentioned).extendedTextMessage.contextInfo.mentionedJid,['1@s.whatsapp.net']);
const testing=reply('testpreview',{handler:'Preview Test',thumbnail:{title:'.testpreview · Admin',category:'Admin',thumbKey:'pieck'}});
assert.ok(compactPreviewContent(testing,'x',thumb,[],{...env,LINK_THUMBNAILS:'off'}));
let errors=0;
assert.equal(await sendCompactOrImage(preview,async()=>undefined,async()=> 'image',()=>errors++),'image');
assert.equal(errors,1);
await assert.rejects(sendCompactOrImage(preview,async()=>{throw Error('preview failed')},async()=>{throw Error('image failed')}),/image failed/);
console.log('Direct protocol preview and fallback tests passed');
