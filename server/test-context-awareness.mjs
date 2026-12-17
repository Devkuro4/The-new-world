import assert from 'node:assert/strict';
import {threadKey, linkReply, needsConversationContext, chatPrompt} from './aiThreads.ts';
import {neutralChatReply, casualStatusReply, saverMicroReply, CONTINUITY_POLICY} from './pieckPersonality.ts';
import {classifyAi, compactHistory} from './groqClient.ts';
const c={source:'baileys',chatMode:'group',groupId:'g',messageId:'m1'};
const k=threadKey(c,'owner');
linkReply(c,'owner',k,'r1');
const follow={...c,messageId:'m2',quotedMessageId:'r1',quotedFromBot:true,quotedText:'i like his vibe'};
assert.equal(threadKey(follow,'owner'),k);
assert.notEqual(threadKey(follow,'other'),k);
const store={[k]:[{role:'assistant',content:'a unique old quote',timestamp:'now'}]};
assert.equal(threadKey({...follow,quotedMessageId:'old',quotedText:'a unique old quote'},'owner',store),k);
assert.notEqual(threadKey({...follow,quotedMessageId:'old',quotedText:'a unique old quote'},'other',store),k);
for(const input of ['You like me?','What about me?',"What's that supposed to mean"]){
 assert.equal(needsConversationContext(input,follow,true),true);
 assert.equal(classifyAi(input,needsConversationContext(input,follow,true)),'standard');
 assert.equal(neutralChatReply(input)??casualStatusReply(input)??saverMicroReply(input),undefined);
}
assert.equal(classifyAi('hi',needsConversationContext('hi',c,false)),'casual');
assert.equal(JSON.parse(chatPrompt(follow,'Kaneki','You like me?')).quotedMessage.author,'Pieck (your previous reply)');
const history=Array.from({length:6},(_,i)=>({role:i%2?'assistant':'user',content:'turn '+i}));
assert.equal(compactHistory(history,'standard').length,6);
assert.match(CONTINUITY_POLICY,/I\/me\/my refers to the current speaker/);
console.log('Context routing, speaker isolation, quote recovery and local fallthrough passed');
