import assert from 'node:assert/strict';
import {newCommunity,communityCommand,extra} from './community.ts';
import {profileIdentity} from './profileMentions.ts';
import {normalizeMentions} from './whatsappIdentity.ts';
import {JpegCache} from './jpegCache.ts';
const state=newCommunity();
const a={id:'owner-kuro'},b={id:'wa-lid-987654321'};
const members=[{id:a.id,jid:'12345@s.whatsapp.net'},{id:b.id,jid:'987654321@lid'}];
const players={[a.id]:a,[b.id]:b};
const run=(player,args,target)=>communityCommand('marry',args,{state,players,player,group:'g',members,target,role:'member',prefix:'.',award(){},transaction(){}});
run(a,['@member'],b.id); run(b,['accept']);
assert.equal(extra(state,a.id).partner,b.id); assert.equal(extra(state,b.id).partner,a.id);
for(const p of [a,b]) { const tag=profileIdentity(state,extra(state,p.id).partner,'12345','g',members); assert.equal(tag.jid,members.find(m=>m.id===extra(state,p.id).partner).jid); assert.equal(normalizeMentions(tag.text,[tag.jid]).text,tag.text); }
assert.equal(profileIdentity(state,a.id,'12345').jid,'12345@s.whatsapp.net');
communityCommand('divorce',[],{state,players,player:b,group:'g',members,role:'member',prefix:'.',award(){},transaction(){}});assert.equal(extra(state,a.id).partner,undefined);assert.equal(extra(state,b.id).partner,undefined);
const cache=new JpegCache(32,2); let calls=0;const encode=async()=>{calls++;return Buffer.from([255,216,255,1]);};
await Promise.all([cache.get(Buffer.from('a'),'q',encode),cache.get(Buffer.from('a'),'q',encode)]);assert.equal(calls,1);
await cache.get(Buffer.from('a'),'q',encode);assert.equal(calls,1);await cache.get(Buffer.from('b'),'q',encode);assert.equal(calls,2);await cache.get(Buffer.from('a'),'other',encode);assert.equal(calls,3);await cache.get(Buffer.from('a'),'q',encode);assert.equal(calls,4);
console.log('Marriage mentions and JPEG cache tests passed');
