import assert from 'node:assert/strict';
import { createPartyEngine, PARTY_DEFS, deferPartyClock } from './partyGames.ts';
const games={},scores={},rewards=[]; let now=1_000_000;
const engine=createPartyEngine(games,scores,(...args)=>rewards.push(args),()=>'.');
const context=(n,extra={})=>({id:`wa-${100+n}`,name:`P${n}`,jid:`${100+n}@s.whatsapp.net`,...extra});
const go=(g,k,s,n=0,extra={})=>engine.handle(g,k,s.split(' '),context(n,extra),now);
const advance=(g)=>{now=games[g].deadline;return engine.tick(now).find(x=>x.group===g).reply;};
const open=(g,k,count=PARTY_DEFS[k].min)=>{
 assert.match(go(g,k,`start ${count}`).text,/LOBBY/);
 assert.match(go(g,k,'join').text,/already joined/);
 assert.equal(go(g,k,'end',99).status,'error');
 let r;for(let i=1;i<count;i++)r=go(g,k,'join',i);
 assert.equal(games[g].players.length,count);assert.notEqual(games[g].phase,'lobby');return r;
};
let r=open('word','wordbomb');let w=games.word;w.fragment='art';let turn=w.turn;
assert.equal(go('word','wordbomb','word artwork',(turn+1)%3).status,'error');
assert.equal(go('word','wordbomb','word artzzzz',turn).status,'error');
assert.match(go('word','wordbomb','word artwork',turn).text,/artwork/);assert.ok(w.deadline-now===10000);w.fragment='art';assert.equal(go('word','wordbomb','word artwork',w.turn).status,'error');
assert.match(advance('word').text,/ran out of time/);assert.match(advance('word').text,/GAME OVER/);assert.equal(games.word,undefined);assert.equal(rewards.length,1);
assert.match(go('word','wordbomb','leaderboard').text,/1 wins/);
r=open('red','redlight');assert.match(r.text,/GREEN/);assert.match(go('red','redlight','move',0).text,/1\/5/);assert.equal(go('red','redlight','move',0).status,'error');assert.match(advance('red').text,/RED/);assert.match(go('red','redlight','move',2).text,/out/);assert.match(advance('red').text,/GREEN/);assert.match(go('red','redlight','move',0).text,/2\/5/);assert.match(advance('red').text,/GAME OVER/);assert.equal(games.red,undefined);
r=open('imp','impostor');assert.equal(r.privateMessages.length,4);assert.equal(r.privateMessages.filter(m=>m.text.includes('IMPOSTOR')).length,1);assert.ok(!r.text.includes(games.imp.secret));assert.equal(go('imp','impostor','clue hint',0).status,'error');games.imp.rolesPending=false;const imp=games.imp.players.findIndex(m=>m.id===games.imp.culprit);for(let i=0;i<4;i++)go('imp','impostor',`clue hint${i}`,i);assert.equal(games.imp.phase,'vote');for(let i=0;i<4;i++){r=go('imp','impostor',`vote ${i===imp?(imp+1)%4+1:imp+1}`,i);}assert.match(r.text,/culprit was exposed/);assert.equal(games.imp,undefined);
r=open('myst','mystery');assert.equal(r.privateMessages.length,5);assert.match(r.text,/Suspects/);games.myst.rolesPending=false;const culprit=games.myst.players.findIndex(m=>m.id===games.myst.culprit);for(let round=0;round<2;round++){for(let i=0;i<5;i++)r=go('myst','mystery','inspect',i);}assert.equal(games.myst.phase,'vote');assert.match(r.text,/Final evidence/);for(let i=0;i<5;i++)r=go('myst','mystery',`accuse ${i===culprit?(culprit+1)%5+1:culprit+1}`,i);assert.match(r.text,/GAME OVER/);assert.equal(games.myst,undefined);
for(const k of ['survival','royale']){
 r=open(k,k);assert.match(r.text,/ROUND 1/);const g=games[k];
 const action=k==='survival'?'gather':'loot';assert.match(go(k,k,action,0).text,/locked/);assert.equal(go(k,k,action,0).status,'error');for(let i=1;i<5;i++)r=go(k,k,action,i);assert.equal(g.round,2);assert.match(r.text,/Round 1 results/);
 for(let i=0;i<4;i++)go(k,k,action,i);r=advance(k);assert.equal(g.players[4].misses,1);for(let i=0;i<4;i++)go(k,k,action,i);r=advance(k);assert.equal(g.players[4].alive,false);assert.match(r.text,/Inactive/);
 while(games[k]){const current=games[k],round=current.round;for(const [i,m] of current.players.entries()){if(!games[k]||games[k].round!==round)break;if(m.alive)r=go(k,k,action,i);}if(games[k])r=advance(k);}
 assert.match(r.text,/GAME OVER/);
}
r=open('quiz','quizbattle');const q=games.quiz;for(let i=0;i<5;i++){const answer='ABCD'[q.questionOrder.indexOf(0)];r=go('quiz','quizbattle',`answer ${answer}`,0);}assert.match(r.text,/GAME OVER/);assert.match(r.text,/@100 wins/);assert.equal(games.quiz,undefined);
r=open('treas','treasure');const t=games.treas;t.question=0;assert.match(go('treas','treasure','hint',0).text,/starts with \*K\*/);assert.equal(go('treas','treasure','hint',1).status,'error');assert.match(go('treas','treasure','answer keyboard',0).text,/correctly/);assert.equal(t.round,2);assert.equal(go('treas','treasure','answer totally wrong',0).status,'error');assert.match(go('treas','treasure','answer second attempt',0).text,/already answered/);assert.match(advance('treas').text,/Time is up/);assert.match(go('treas','treasure','end',99,{owner:true}).text,/ended/);assert.equal(games.treas,undefined);
r=open('alliance','royale');go('alliance','royale','ally 2',0);go('alliance','royale','ally 1',1);for(let i=2;i<5;i++)go('alliance','royale','defend',i);assert.equal(games.alliance.players[0].allyId,context(1).id);go('alliance','royale','attack 2',0);for(let i=1;i<5;i++)r=go('alliance','royale','defend',i);assert.match(r.text,/betrayed/);assert.equal(games.alliance.players[0].allyId,undefined);go('alliance','royale','end');
// Independent sessions, aliases, stale timers, owner override, lobby expiration.
go('a','wordbomb','start 4');go('b','wordbomb','start 4');assert.equal(go('a','wordbomb','join',99,{aliases:['wa-100']}).status,'error');assert.equal(go('a','royale','start').status,'error');assert.equal(go('a','wordbomb','end',99,{owner:true}).status,undefined);assert.ok(games.b);assert.match(advance('b').text,/Lobby expired/);
// Delivery time is bounded and cannot be used to sneak a move before green is announced.
r=open('delivery','redlight');const d=games.delivery;const arm=deferPartyClock(games,'delivery');assert.ok(d.deliveryPending);assert.equal(go('delivery','redlight','move').status,'error');arm();assert.equal(d.deliveryPending,false);assert.match(go('delivery','redlight','move',0).text,/moved/);go('delivery','redlight','end');
assert.equal(Object.keys(games).length,0);console.log('PASS: all eight party games, all lobby guards, word validation/timeout, red/green elimination, role setup, voting, round combat, quiz scoring, riddle answer, inactivity, rewards, group isolation and delivery grace.');
