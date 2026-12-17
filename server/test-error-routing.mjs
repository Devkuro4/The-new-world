import assert from 'node:assert/strict';
import {isPlayerCommandError, shouldReportReplyError} from './chatControl.ts';
for(const text of ['Claim your starter cards first with .starter.', 'Kaneki needs to claim starter cards with .starter.', 'Insufficient Spirit Orbs: need 50, have 0', 'No active battle in this group', 'Invalid Battle Deck slot', 'Healing is on cooldown','Not your turn','Daily Tower attempt already used. Come back tomorrow.']) {
 assert.equal(isPlayerCommandError(new Error(text)),true,text);
 assert.equal(shouldReportReplyError({status:'error',handler:'Command Validation',text}),false,text);
}
for(const text of ['AI service unavailable: gemini: HTTP 503','database connection failed','Starter roster is incomplete','Unexpected bot engine error','Missing character moves: X']) {
 assert.equal(isPlayerCommandError(new Error(text)),false,text);
 assert.equal(shouldReportReplyError({status:'error',handler:'Error Handler',text}),true,text);
}
assert.equal(isPlayerCommandError(new TypeError('Invalid collection index')),false);
assert.equal(shouldReportReplyError({status:'error',handler:'Mafia',text:'Voting has closed. Wait for the verdict.'}),false);
assert.equal(shouldReportReplyError({status:'error',handler:'Economy',text:'Insufficient Gold (429 required)'}),false);
assert.equal(shouldReportReplyError({status:'error',handler:'Groq AI',text:'API key is not configured'}),true);
console.log('Error routing tests passed');
