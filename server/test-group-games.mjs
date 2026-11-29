import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { normalizeMentions, rememberIdentity, identityJids } from './whatsappIdentity.ts';
const scratch = mkdtempSync(join(tmpdir(), 'pieck-games-'));
// Test actual game/transport code with no network, credentials or native graphics dependencies.
const modules = {
  'dotenv/config': '',
  'yt-search': 'module.exports = function () { throw new Error("Test: no media access"); };',
  '@napi-rs/canvas': 'exports.GlobalFonts={registerFromPath(){return true}}; exports.createCanvas=()=>{throw Error("No canvas in game tests")}; exports.loadImage=async()=>{throw Error("No canvas in game tests")};',
  'pino': 'module.exports = () => ({});',
  '@whiskeysockets/baileys': 'exports.Browsers={}; exports.DisconnectReason={}; exports.downloadMediaMessage=()=>{}; exports.fetchLatestBaileysVersion=()=>{}; exports.makeCacheableSignalKeyStore=()=>{}; exports.useMultiFileAuthState=()=>{}; exports.BufferJSON={}; exports.initAuthCreds=()=>{}; exports.proto={};',
};
const stubPaths = Object.fromEntries(Object.entries(modules).map(([name, content], i) => {
  const file = join(scratch, `${i}.cjs`); writeFileSync(file, content); return [name, pathToFileURL(file).href];
}));
const hooks = registerHooks({resolve(specifier, context, next) { if (stubPaths[specifier]) return {url:stubPaths[specifier], shortCircuit:true}; return next(specifier, context); }});
process.env.DATA_DIR = scratch;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
try {
  const {botState, handleIncomingMessage, tickGroupGames, flushStateNow, finishMafiaRoleSetup, deferGameClock} = await import('./botEngine.ts');
  const {sendBotReply} = await import('./baileysManager.ts');
  const group = '123@g.us';
  botState.groupSettings.isOpen = true;
  const player = i => `wa-${700+i}`;
  const jid = i => `${700+i}@s.whatsapp.net`;
  const cmd = (text, i=0, options={}) => handleIncomingMessage({text, senderId:player(i), senderName:`Player ${i}`, senderRole:'everyone', source:'baileys', chatMode:'group', groupId:group, reactionSenderJid:jid(i), ...options});
  const log = [];
  const sock = { async sendMessage(to, content) {log.push({to,content}); return {key:{id:String(log.length)}};}, async groupSettingUpdate(to,mode) {log.push({to,mode});} };
  const send = (reply) => sendBotReply(sock,group,undefined,reply);
  const long = '221734560989999@lid';
  assert.deepEqual(normalizeMentions('@221734560989999', [long]), {text:'@member-9999',mentions:[long]});
  rememberIdentity(identityJids(long, '2348012345678@s.whatsapp.net'));
  assert.deepEqual(normalizeMentions('@221734560989999', [long]), {text:'@2348012345678',mentions:['2348012345678@s.whatsapp.net']});
  assert.equal(normalizeMentions('raw 221734560989999 and @1234', [long]).text, 'raw 221734560989999 and @1234');
  await cmd('.hotpotato start');
  assert.match((await cmd('.hotpotato join')).text,/already joined/);
  await cmd('.hotpotato join',1); await cmd('.hotpotato join',2);
  assert.match((await cmd('.hotppotato join',1)).text,/already joined/);
  assert.equal(botState.activeHotPotato[group].players.length,3);
  const begin = await cmd('.hotpotato begin'); assert.match(begin.text,/10 seconds/); assert.equal(begin.thumbnail,undefined);
  assert.equal((await cmd('.hotpotato begin')).status,'error');
  let potato = botState.activeHotPotato[group];
  assert.ok(potato.deadline-Date.now()<=10000 && potato.deadline-Date.now()>9000);
  assert.ok(potato.passesLeft>=3&&potato.passesLeft<=6);
  const holder = potato.players.findIndex(m=>m.id===potato.holderId);
  const target = (holder+1)%3;
  potato.passesLeft=2; potato.deadline=Date.now()+1000;
  assert.match((await cmd(`.hotpotato pass ${target+1}`,holder)).text,/10 seconds/);
  assert.equal(potato.holderId,player(target)); assert.ok(potato.deadline-Date.now()>9000);
  assert.equal((await cmd('.hotpotato end',2)).status,'error');
  const arm = deferGameClock(group,'Hot Potato'); assert.ok(potato.deadline-Date.now()>10000); arm(); assert.ok(potato.deadline-Date.now()<=10000);
  potato.deadline=Date.now()-1;
  let notice = tickGroupGames().find(n=>n.group===group);
  assert.match(notice.reply.text,/exploded.*Time ran out/s); assert.equal(potato.players.filter(p=>p.alive).length,2);
  potato.deadline=Date.now()-1;
  notice=tickGroupGames().find(n=>n.group===group); assert.match(notice.reply.text,/wins Hot Potato/); assert.equal(botState.activeHotPotato[group],undefined);
  await cmd('.hotpotato start'); assert.match((await cmd('.hotppotato end',9,{senderRole:'owner'})).text,/ended/);
  await cmd('.hotpotato start'); botState.activeHotPotato[group].deadline=Date.now()-1; assert.match(tickGroupGames()[0].reply.text,/time limit/);
  // Mafia automatic setup, role DMs, explicit night close, and dawn/vote timers.
  await cmd('.mafia start bot 7');
  assert.match((await cmd('.mafia join')).text,/already joined/);
  let opening; for(let i=1;i<7;i++) opening=await cmd('.mafia join',i);
  assert.equal(opening.privateMessages.length,7); assert.equal(opening.followUp.groupMode,'announcement');
  const mafia = botState.activeMafia[group]; assert.equal(mafia.rolesPending,true);
  await send(opening);
  assert.equal(log[0].to,group); assert.match(log[0].content.text,/MAFIA BEGINS/);
  assert.equal(log.slice(1,8).filter(x=>x.to!==group).length,7); assert.equal(log[8].mode,'announcement'); assert.match(log[9].content.text,/NIGHT 1/); assert.equal(mafia.rolesPending,false);
  // Force roles for deterministic vote/timeout checks.
  mafia.players.forEach((m,i)=>{m.role=i===0?'mafia':i===1?'doctor':i===2?'detective':'civilian';m.alive=true;});
  assert.equal((await cmd('.mafia kill 1',0,{chatMode:'dm',groupId:undefined})).status,'error');
  assert.equal((await cmd('.mafia kill 4',0)).status,'error');
  mafia.deadline=Date.now()-1; notice=tickGroupGames()[0]; assert.equal(mafia.phase,'day'); assert.equal(notice.reply.groupMode,'not_announcement'); assert.ok(mafia.deadline-Date.now()>179000);
  await send(notice.reply); assert.equal(log.at(-2).mode,'not_announcement');
  // Make six members vote in a tie while player 6 misses two consecutive votes.
  for(let i=0;i<6;i++) await cmd(`.mafia vote ${i%2===0?4:5}`,i);
  mafia.deadline=Date.now()-1; notice=tickGroupGames()[0]; assert.equal(mafia.players[6].missedVotes,1); assert.equal(notice.reply.followUp.groupMode,'announcement'); await send(notice.reply); assert.equal(log.at(-2).mode,'announcement');
  mafia.deadline=Date.now()-1; notice=tickGroupGames()[0]; await send(notice.reply);
  for(let i=0;i<6;i++) await cmd(`.mafia vote ${i%2===0?4:5}`,i);
  mafia.deadline=Date.now()-1; notice=tickGroupGames()[0]; assert.equal(mafia.players[6].alive,false); assert.match(notice.reply.text,/missing two votes/); await send(notice.reply);
  assert.equal((await cmd('.mafia end',4)).status,'error');
  const stop=await cmd('.mafia end',0,{chatMode:'dm',groupId:undefined}); assert.equal(stop.groupMessages[0].groupMode,'not_announcement');
  await sendBotReply(sock,jid(0),undefined,stop); assert.equal(log.at(-2).mode,'not_announcement'); assert.equal(botState.activeMafia[group],undefined);
  assert.equal(botState.pendingMafiaReopen[group],undefined);
  // Player host + failed role DM must cancel and reopen.
  await cmd('.mafia start player'); for(let i=1;i<7;i++) await cmd('.mafia join',i);
  const launch=await cmd('.mafia begin');
  const failingSock={...sock, async sendMessage(to,content){if(to===jid(3)) throw Error('Cannot DM');return sock.sendMessage(to,content)}};
  await sendBotReply(failingSock,group,undefined,launch);
  assert.equal(botState.activeMafia[group],undefined); assert.match(log.at(-1).content.text,/roles could not be delivered/); assert.equal(log.at(-2).mode,'not_announcement');
  flushStateNow();
  console.log('PASS: identity mapping, duplicate joins, owner/host stop, potato timer/reset/explosion, Mafia role delivery, night/day modes, vote timers, inactivity and role DM failure.');
} finally { hooks.deregister(); rmSync(scratch,{recursive:true,force:true}); }
