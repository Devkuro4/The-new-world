import assert from 'node:assert/strict';
import { conversationPolicy, neutralChatReply, casualStatusReply, COMPACT_PERSONALITY, saverMicroReply } from './pieckPersonality.ts';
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

for (const [input, expected] of [['hi','hey'],['umm','hm?'],['gm','morning'],['GM!','morning'],['hi explain recursion',undefined],['I am the best',undefined]]) assert.equal(neutralChatReply(input),expected);
assert.ok(engine.includes('localConversationReply(input, history, params.quotedText, params.quotedFromBot'));
assert.ok(engine.includes('validateConversationReply(input, rawReply'));
assert.equal(casualStatusReply('Hydd'), 'not bad, you?');
assert.equal(casualStatusReply("I'm alr you?", 'not bad, you?'), 'not bad either');
assert.equal(casualStatusReply('wbu', 'how are you?'), 'not bad either');
assert.equal(casualStatusReply('how do I fix Python?'), undefined);
assert.equal(casualStatusReply('wbu', 'I prefer anime'), undefined);
console.log('PASS: neutral micro-turns and non-greeting fallthrough');

for (const policy of [text, voice, COMPACT_PERSONALITY]) { assert.match(policy, /nonchalant/i); assert.match(policy, /truthfully/i); assert.match(policy, /never volunteer/i); assert.match(policy, /people-please/i); }
assert.equal(neutralChatReply("thanks"), "np");
assert.equal(neutralChatReply("are you a bot?"), undefined);
assert.equal(saverMicroReply("I am genuinely upset"), undefined);
console.log("PASS: dry tone and truthful identity policy");
