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
  const {sendBotReply,enforceManualWarning} = await import('./baileysManager.ts');
  const {groupOf,settingsFor}=await import('./community.ts');
  const group = '123@g.us';
  botState.groupSettings.isOpen = true;
  const player = i => `wa-${700+i}`;
  const jid = i => `${700+i}@s.whatsapp.net`;
  const cmd = (text, i=0, options={}) => handleIncomingMessage({text, senderId:player(i), senderName:`Player ${i}`, senderRole:'everyone', source:'baileys', chatMode:'group', groupId:group, reactionSenderJid:jid(i), ...options});
  const guideNames = ['mafia','hotpotato','impostor','redlight','survival','wordbomb','mystery','treasure','quizbattle','royale'];
  for (const name of guideNames) {
    const reply = await cmd(`.${name} info`);
    assert.match(reply.text, /HOW TO PLAY/);
    assert.equal(reply.thumbnail, undefined);
    assert.equal(reply.handler, 'Game Guide');
  }
  const directory = await cmd('.game info');
  assert.equal(directory.text, (await cmd('.games info')).text);
  for (const name of guideNames) assert.ok(directory.text.includes(`.${name} info`));
  await cmd('.hotpotato start');
  const snapshot = JSON.stringify(botState.activeHotPotato[group]);
  const xp = botState.players[player(0)].xp;
  await cmd('.hotpotato info'); await cmd('.wordbomb info'); await cmd('.game info');
  assert.equal(JSON.stringify(botState.activeHotPotato[group]), snapshot);
  assert.equal(botState.players[player(0)].xp, xp);
  await cmd('.hotpotato end');
  const log = [];
  const sock = { async sendMessage(to, content) {log.push({to,content}); return {key:{id:String(log.length)}};}, async groupSettingUpdate(to,mode) {log.push({to,mode});} };
  const send = (reply) => sendBotReply(sock,group,undefined,reply);
  // The complete vertical menu is sent as one image caption, not preview + text.
  const menu = await cmd('.menu');
  assert.equal(menu.handler, 'Menu');
  assert.equal(menu.imageCaption, menu.text);
  assert.equal(menu.hideText, true);
  assert.ok(menu.text.length > 1024);
  assert.match(menu.text, /\.hotpotato\n/);
  assert.match(menu.text, /\n\.play(?:\n|$)/);
  for (const c of botState.commands.filter(c=>c.enabled)) assert.ok(menu.text.split('\n').includes('.'+c.name), 'Missing command: '+c.name);
  await send(menu);
  assert.equal(log.length, 1);
  assert.ok(Buffer.isBuffer(log[0].content.image));
  assert.equal(log[0].content.caption, menu.text);
  log.length=0;
  await sendBotReply({async sendMessage(to,content){if(content.image)throw Error('mock media failure');log.push({to,content});return {key:{id:'fallback'}};}},group,undefined,menu);
  assert.equal(log.length,1);
  assert.equal(log[0].content.text,menu.text);
  log.length=0;
  // Actual reply transport must finish preview before starting the provider job.
  const playbackOrder = [];
  const musicFile = join(scratch, 'music.m4a');
  writeFileSync(musicFile, 'mock audio');
  const musicSock = { async sendMessage(to, content) { playbackOrder.push(content.image ? 'thumbnail' : content.audio ? 'audio' : 'text'); return {key:{id:'music-'+playbackOrder.length}}; } };
  await sendBotReply(musicSock, group, undefined, {text:'Now playing', imageBuffer:Buffer.from('mock image'), imageCaption:'Now playing', hideText:true, handler:'Vid Kraken', pendingKind:'audio', startPendingMedia:async()=>{playbackOrder.push('start download');return {path:musicFile};}});
  assert.deepEqual(playbackOrder, ['thumbnail','start download','audio']);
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
  // New party games use the actual command router, role delivery and persistent player economy.
  assert.match((await cmd('.games')).text,/Find the Impostor/);
  assert.match((await cmd('.games')).text,/Battle Royale/);
  await cmd('.impostor start'); await cmd('.impostor join',1); await cmd('.impostor join',2);
  const impStart = await cmd('.impostor join',3);
  assert.equal(impStart.privateMessages.length,4); assert.equal(impStart.thumbnail,undefined);
  assert.equal(botState.partyGames[group].rolesPending,true);
  const impClock = deferGameClockForParty();
  await send(impStart); impClock();
  assert.equal(botState.partyGames[group].rolesPending,false);
  assert.equal(botState.partyGames[group].deliveryPending,false);
  assert.equal((await cmd('.impostor end',4)).status,'error');
  assert.match((await cmd('.impostor end',4,{senderRole:'owner'})).text,/ended/);
  await cmd('.mystery start'); for(let i=1;i<4;i++)await cmd('.mystery join',i);
  const mysteryStart=await cmd('.mystery join',4);
  await sendBotReply(failingSock,group,undefined,mysteryStart);
  assert.equal(botState.partyGames[group],undefined); assert.match(log.at(-1).content.text,/secret roles could not be delivered/);
  await cmd('.quizbattle start'); await cmd('.quizbattle join',1);
  const quiz=botState.partyGames[group]; const wallet=botState.players[player(0)].wallet;
  let win; for(let i=0;i<5;i++)win=await cmd(`.quizbattle answer ${'ABCD'[quiz.questionOrder.indexOf(0)]}`);
  assert.match(win.text,/GAME OVER/); assert.equal(botState.players[player(0)].wallet,wallet+250);
  assert.match((await cmd('.quizbattle leaderboard')).text,/1 wins/);
  await cmd('.wordbomb start'); await cmd('.wordbomb join',1); await cmd('.wordbomb join',2);
  botState.partyGames[group].deadline=Date.now()-1;
  assert.match(tickGroupGames()[0].reply.text,/ran out of time/);
  await cmd('.wordbomb end');
  // Opt-in removal must verify current roles, and must never kick protected staff.
  const modGroup='moderation@g.us', g=groupOf(botState.community,modGroup), gs=settingsFor(botState.community,modGroup,botState.groupSettings);
  const actor='wa-800', victim='wa-801';g.warnings[victim]=3;let removals=0;
  const roster=[{id:'800@s.whatsapp.net',admin:'admin'},{id:'801@s.whatsapp.net',admin:null},{id:'802@s.whatsapp.net',admin:'admin'}];
  const modSock={user:{id:'802@s.whatsapp.net'},groupMetadata:async()=>({participants:roster}),groupParticipantsUpdate:async()=>{removals++;return [{status:'200'}]}};
  assert.equal(await enforceManualWarning(modSock,modGroup,actor,victim,'801@s.whatsapp.net'),'');assert.equal(removals,0);
  gs.autoWarnKick=true;roster[1].admin='admin';assert.match(await enforceManualWarning(modSock,modGroup,actor,victim,'801@s.whatsapp.net'),/Protected/);assert.equal(removals,0);
  roster[1].admin=null;roster[0].admin=null;assert.match(await enforceManualWarning(modSock,modGroup,actor,victim,'801@s.whatsapp.net'),/permissions/);assert.equal(removals,0);
  roster[0].admin='admin';assert.match(await enforceManualWarning(modSock,modGroup,actor,victim,'801@s.whatsapp.net'),/removed/);assert.equal(removals,1);assert.equal(g.warnings[victim],undefined);
  console.log('PASS: opt-in three-warning removal, fresh permissions, protected staff and warning settlement');
  function deferGameClockForParty(){return deferGameClock(group,'Party Games');}
  flushStateNow();
  console.log('PASS: identity mapping, duplicate joins, owner/host stop, potato timer/reset/explosion, Mafia role delivery, night/day modes, vote timers, inactivity and role DM failure.');
} finally { hooks.deregister(); rmSync(scratch,{recursive:true,force:true}); }
