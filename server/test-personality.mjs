import assert from 'node:assert/strict';
import { conversationPolicy, neutralChatReply } from './pieckPersonality.ts';
import { readFileSync } from 'node:fs';
const text = conversationPolicy();
const voice = conversationPolicy('voice');
for (const phrase of ['Master Kaneki','Nigerian English','drop the sarcasm','professional','Never invent shared history','AI bot']) assert.ok(text.includes(phrase), phrase);
assert.ok(voice.startsWith(text.split('\nTEXT CHAT:')[0]));
assert.ok(voice.includes('at most 12 words'));
const engine=readFileSync(new URL('./botEngine.ts',import.meta.url),'utf8');
const wa=readFileSync(new URL('./baileysManager.ts',import.meta.url),'utf8');
assert.ok(engine.includes('${conversationPolicy()}'));
assert.ok(wa.includes("askGroqText(question,conversationPolicy('voice'), [], 'casual')"));
assert.ok(wa.includes("voiceToken !== 'vn'"));
console.log('PASS: shared personality policy and integration anchors');

for (const [input, expected] of [['hi','heyy'],['umm','hm?'],['gm','morninggg'],['GM!','morninggg'],['hi explain recursion',undefined],['I am the best',undefined]]) assert.equal(neutralChatReply(input),expected);
assert.ok(engine.includes('params.quotedText ? undefined : neutralChatReply(input)'));
console.log('PASS: neutral micro-turns and non-greeting fallthrough');
