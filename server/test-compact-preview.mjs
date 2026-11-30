import assert from 'node:assert/strict';
import {compactPreviewContent, sendCompactOrImage} from './compactPreview.ts';
const env={RENDER_EXTERNAL_URL:'https://pieck.example.com'};
const thumb=Buffer.alloc(5331);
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
