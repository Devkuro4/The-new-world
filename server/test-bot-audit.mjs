import assert from 'node:assert/strict';
import { registerHooks, createRequire } from 'node:module';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CARD_ART_HEIGHT, CARD_ART_WIDTH, loadCardArtwork, normalizeCardArtwork } from './cardBattleArtwork.ts';
import { accountIds, identityJids, selectTarget } from './whatsappIdentity.ts';

const require = createRequire(import.meta.url);
const { run, services, tick } = require('./cardBattle/adapter.cjs');
const { getCard, getCollectible, collectibleList, isBattleReady, cardArtwork, spritePath } = require('./cardBattle/registry.cjs');
const catalog = require('./cardBattle/mazoku-cards.json');
const artworkMap = require('./cardBattle/card-artwork-map.json');
assert.equal(catalog.length,491);
assert.equal(collectibleList().length,491);
assert.equal(new Set(collectibleList().map(card => card.id)).size,491);
assert.equal(collectibleList().filter(card => card.battleReady).length,90);
assert.equal(collectibleList().filter(card => !card.battleReady).length,401);
assert.equal(Object.keys(artworkMap).length,90);
for (const id of Object.keys(artworkMap)) {
  assert.equal(getCard(id).id,id);
  assert.match(cardArtwork(id).imageUrl,/^https:\/\/cdn7\.mazoku\.cc\/cards\//);
  assert.match(spritePath(id),/sprites/);
}
assert.ok(cardArtwork('variant-ba03b2db-1aeb-4967-8709-d6d0bc2d7cb9'));
assert.ok(cardArtwork('variant-36199758-361f-4af6-b114-97e427735b59'));
assert.ok(cardArtwork('variant-f73bc20e-63f4-42ba-bd0b-c74bd48de10a'));
assert.ok(cardArtwork('variant-788d08f8-913f-48b2-809b-ae8ce3480fe9'));
assert.equal(await loadCardArtwork({imageUrl:'https://example.test/image.avif',pageUrl:''}),undefined);
{
  const { createCanvas, loadImage } = require('@napi-rs/canvas');
  const source = createCanvas(120, 360);
  const context = source.getContext('2d');
  context.fillStyle = '#ff0000';
  context.fillRect(0, 0, 120, 360);
  const normalized = await normalizeCardArtwork(source.toBuffer('image/png'));
  assert.ok(normalized);
  const image = await loadImage(normalized);
  assert.equal(image.width, CARD_ART_WIDTH);
  assert.equal(image.height, CARD_ART_HEIGHT);
}
const catalogBattle=collectibleList().find(card=>card.battleReady);
assert.ok(catalogBattle?.battleReady);
assert.equal(isBattleReady(catalogBattle.id),true);
const catalogGojo=collectibleList().find(card=>card.name==='Gojo Satoru');
const catalogNonBattle=collectibleList().find(card=>!card.battleReady);
assert.equal(isBattleReady(catalogNonBattle.id),false);
assert.equal(getCollectible(catalogNonBattle.id).catalogId,catalogNonBattle.catalogId);
const meta = [{ id: '900@lid', phoneNumber: '123@s.whatsapp.net' }];
assert.deepEqual(identityJids('900:2@lid', undefined, meta), ['900@lid', '123@s.whatsapp.net']);
assert.deepEqual(accountIds(identityJids('123@lid'), '123'), ['wa-lid-123']);
assert.deepEqual(identityJids('123@lid', undefined, meta), ['123@lid']);
assert.deepEqual(identityJids('900@lid', '456@s.whatsapp.net', meta), ['900@lid']);
assert.equal(selectTarget(['900@lid'], true, '777@lid'), '900@lid');
assert.equal(selectTarget([], true, '777:5@lid'), '777@lid');
assert.equal(selectTarget([], false), undefined);
assert.equal(selectTarget([], true, '123@g.us'), null);
assert.equal(selectTarget(['900@lid','777@lid'], false), null);

const state = {};
const a = { player: 'a', group: '120@g.us', prefix: '.', label: x => x };
const b = { ...a, player: 'b' };
const call = (who, command, ...args) => run(state, who, command, args);
assert.throws(() => call(a, 'claim'), /Claim your starter cards first/);
call(a, 'start');
call(a, 'start');
const starter = services(state).economy.info('a');
assert.equal(starter.cards.length, 4);
assert.equal(starter.credits, 250);
assert.equal(new Set(starter.cards.map(card => card.id)).size, 4);
assert.ok(starter.cards.every(card => card.level === 5 && ['Common','Uncommon'].includes(getCard(card.id).rarity)));
assert.match(call(a,'catalog').text,/491\/491 cards · Page 1\/25/);
assert.match(call(a,'catalog','Horimiya').text,/Horimiya/);
assert.match(call(a,'ss').text,/Attack on Titan · 10 cards/);
assert.match(call(a,'ss','Jujutsu','Kaisen').text,/10 cards · Page 1\/1/);
assert.match(call(a,'ss','Jujutsu','Kaisen').text,/Gojo Satoru/);
assert.match(call(a,'ci','Gojo','Satoru','C').text,/1 cards · Tier C · Page 1\/1/);
assert.match(call(a,'ci','Gojo','Satoru','C').text,/Gojo Satoru · Jujutsu Kaisen · Common/);
assert.match(call(a,'ci','UR').text,/Tier UR/);
assert.match(call(a,'ci','Gojo','UR').text,/No cards matched that name and tier/);
state.economy.players.a.items.universal=1;
const beforePackCount=state.economy.players.a.cards.length;
const pack=call(a,'openpack');
const packed=state.economy.players.a.cards.slice(beforePackCount);
assert.ok(packed.length===3||packed.length===4);
assert.ok(packed.every(card=>card.id.startsWith('catalog:')));
assert.ok(pack.artwork?.imageUrl);
const lockedIndex=state.economy.players.a.cards.findIndex(card=>!isBattleReady(card.id))+1;
assert.ok(lockedIndex>0);
assert.match(call(a,'card',String(lockedIndex)).text,/Battle support is coming later/);
assert.throws(()=>call(a,'card',String(lockedIndex),'moves'),/Moves will be available/);
assert.throws(()=>call(a,'t2col','1',String(lockedIndex)),/battle-ready/);
assert.throws(()=>call(a,'battledeck',String(lockedIndex),'1'),/battle-ready/);
state.economy.players.a.cards.push({id:catalogBattle.id,uid:'catalog-battle',level:5,xp:0});
const battleIndex=state.economy.players.a.cards.findIndex(card=>card.id===catalogBattle.id)+1;
call(a,'t2col','1',String(battleIndex));
assert.equal(services(state).deck('a')[0].uid,'catalog-battle');
assert.throws(() => call({ ...a, target:'b' }, 'pvp', '@b'), /needs to claim starter/);
call(b, 'start');
call(a, 'battledeck', '2', '1');
const saved = [...state.decks.a];
const restored = JSON.parse(JSON.stringify(state));
assert.deepEqual(services(restored).deck('a').map(card => card.uid), saved);
call({ ...a, target:'b' }, 'pvp', '@b');
assert.throws(() => call({ ...b, group:'121@g.us' }, 'pvp', 'accept'), /No pending challenge/);
assert.equal(call(b,'pvp','accept').battle.mode, 'pvp');
call(b,'forfeit');
assert.equal(services(state).economy.info('a').credits,350);
assert.equal(services(state).economy.info('b').credits,275);
const first = call(a,'wild');
const firstCard = services(state).wild.get(a.group).card.id;
assert.match(first.text,/WILD CARD SPOTTED/);
call(a,'wild');
assert.notEqual(services(state).wild.get(a.group).card.id, firstCard);
assert.deepEqual(first.artwork,cardArtwork(firstCard));
assert.equal(first.imagePath,undefined);
const scheduled = { nextSpawn:{[a.group]:Date.now()-1}, settings:{spawnChance:1,spawnCooldownMs:1800000} };
const [notice] = tick(scheduled);
assert.equal(notice.group,a.group);
assert.deepEqual(notice.artwork,cardArtwork(services(scheduled).wild.get(a.group).card.id));
assert.equal(notice.imagePath,undefined);
const claimOut = call(a,'claim');
assert.match(claimOut.text,/^\*CARD BATTLE\*\n\na has challenged .+\n\n.+:\n".+"\n\n\*BATTLE STARTING\.\.\.\*$/);
assert.ok(!claimOut.text.includes('WILD CARD CLAIMED'));
assert.ok(claimOut.followUp?.battle);
const battleEncounter = services(state).wild.get(a.group).id;
assert.match(call(b,'wild').text,/IN PROGRESS/);
assert.equal(services(state).wild.get(a.group).id,battleEncounter);
assert.throws(() => call(a,'shop','99'),/Unknown shop/);
assert.equal(state.shop.a,undefined);

// The command engine runs with text-only test doubles for optional I/O dependencies.
const mocks = {
  'dotenv/config': '',
  'yt-search': 'export default function(){ throw Error("No media access in regression tests"); }',
  '@napi-rs/canvas': 'export const GlobalFonts={registerFromPath(){return true}}; export function createCanvas(){ throw Error("Text-only regression test"); } export function loadImage(){ throw Error("Text-only regression test"); }',
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'node:child_process' && context.parentURL?.includes('/botEngine.ts')) {
      return { url: 'data:text/javascript,export const execFile = (...args) => globalThis.auditExecFile(...args)', shortCircuit: true };
    }
    if (Object.hasOwn(mocks,specifier)) return { url: 'data:text/javascript,'+encodeURIComponent(mocks[specifier]), shortCircuit: true };
    return next(specifier,context);
  },
});
const scratch = mkdtempSync(join(tmpdir(),'pieck-audit-'));
process.env.DATA_DIR = scratch;
delete process.env.SUPABASE_URL;
try {
  const { botState, findCommand, handleIncomingMessage, takeAfkReturn, migrateCardBattleRoster, finishMafiaRoleSetup, flushStateNow } = await import('./botEngine.ts');
  const legacyRosterState = { cardBattle:{ settings:{}, economy:{players:{legacy:{cards:[{id:'izumi-miyamura-base',uid:'old',level:5}],receipts:{'starter-v2':true}}}}, wild:{groups:{old:{}}}, decks:{legacy:['old']} } };
  migrateCardBattleRoster(legacyRosterState);
  assert.deepEqual(legacyRosterState.cardBattle.economy.players.legacy.cards,[]);
  assert.equal(legacyRosterState.cardBattle.economy.players.legacy.receipts['starter-v2'],undefined);
  assert.deepEqual(legacyRosterState.cardBattle.wild,{});
  assert.deepEqual(legacyRosterState.cardBattle.decks,{});
  botState.groupSettings.isOpen = true;
  const playerA = 'wa-700';
  const playerB = 'wa-lid-900';
  const command = (text, params = {}) => handleIncomingMessage({
    senderId: playerA, senderName:'Audit Alice', senderRole:'everyone', chatMode:'group', source:'baileys',
    groupId:'123@g.us', text, ...params,
  });
  await command('.p', { senderId:playerB, senderName:'Audit Bob' });
  const bob = structuredClone(botState.players[playerB]);
  const target = ['wa-123',playerB];
  assert.match((await command('.p @900', { targetAccountIds:target, hasTargetMention:true })).text,/Audit Bob/);
  assert.match((await command('.profile', { targetAccountIds:target })).text,/Audit Bob/);
  assert.match((await command('.p')).text,/Audit Alice/);
  assert.equal((await command('.p @900',{ targetAccountIds:[] })).status,'error');
  assert.equal((await command('.p @900')).status,'error');
  assert.deepEqual(botState.players[playerB],bob);
  assert.equal(botState.players['wa-123'],undefined);
  await command('.rename Alice New',{ targetAccountIds:target });
  assert.equal(botState.players[playerA].name,'Alice New');
  assert.equal(botState.players[playerB].name,'Audit Bob');
  const styledName='𝕯𝖊𝖛 𝕶𝖚𝖗𝖔 ✦ 影 🖤';
  const styledProfile=await command(`.setname ${styledName}`);
  assert.equal(botState.players[playerA].name,styledName);
  assert.match(styledProfile.text,/𝕯𝖊𝖛 𝕶𝖚𝖗𝖔 ✦ 影 🖤/u);
  await command(`.setname ${'🖤'.repeat(30)}`);
  assert.equal([...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(botState.players[playerA].name)].length,24);
  assert.equal(botState.players[playerA].name,'🖤'.repeat(24));
  assert.equal((await command('.wild',{chatMode:'dm'})).status,'blocked');
  assert.equal((await command('.kick @900')).status,'blocked');
  assert.equal(findCommand('auction'),undefined);
  assert.equal(findCommand('col'),undefined);
  assert.equal(findCommand('startbattle'),undefined);
  const registeredCardCommands=['cb','starter','cards','catalog','ss','ci','card','deck','battledeck','swap','t2col','wild','claim','pvp','tower','exped','move','switch','desperate','pass','forfeit','heal','cardshop','openpack','openspack','bag','merge','learn','cmi','effects'];
  assert.ok(registeredCardCommands.every(name=>findCommand(name)?.name===name));
  assert.equal(new Set(botState.commands.map(command=>command.name)).size,botState.commands.length);
  assert.equal(findCommand('cardshop').name,'cardshop');
  assert.equal(findCommand('shop').name,'shop');
  assert.equal(findCommand('use').name,'use');
  assert.equal(findCommand('games').name,'games');
  assert.equal(findCommand('mafia').name,'mafia');
  assert.equal(findCommand('potato').name,'hotpotato');
  assert.match((await command('.games')).text,/Mafia.*Hot Potato/s);
  assert.match((await command('.mafia start')).text,/CHOOSE A MAFIA HOST/);
  await command('.mafia start bot',{reactionSenderJid:'700@s.whatsapp.net'});
  let mafiaStart;
  for (let i=1;i<=6;i++) {
    mafiaStart=await command('.mafia join',{senderId:`wa-80${i}`,senderName:`Player ${i}`,reactionSenderJid:`80${i}@s.whatsapp.net`});
  }
  assert.equal(mafiaStart.privateMessages?.length,7);
  assert.equal(mafiaStart.mentions?.length,7);
  assert.match(mafiaStart.followUp?.text,/1\. @700/);
  assert.equal(mafiaStart.followUp?.groupMode,'announcement');
  assert.ok(mafiaStart.privateMessages?.every(message=>message.mentions?.length));
  assert.doesNotMatch(mafiaStart.text,/DOCTOR|DETECTIVE|CIVILIAN/);
  assert.equal(botState.activeMafia['123@g.us'].phase,'night');
  botState.activeMafia['123@g.us'].players[1].alive=false;
  assert.match((await command('.mafia status')).text,/2\. @801 — eliminated/);
  botState.activeMafia['123@g.us'].players[1].alive=true;
  assert.match((await command('.mafia status')).text,/NIGHT/);
  assert.equal((await command('.mafia begin')).status,'error');
  assert.equal((await command('.mafia stop',{senderId:'wa-801',senderName:'Player 1'})).status,'error');
  assert.match((await command('.mafia stop',{senderRole:'admin'})).text,/ended/);
  await command('.mafia start player',{reactionSenderJid:'700@s.whatsapp.net'});
  for (let i=1;i<=6;i++) await command('.mafia join',{senderId:`wa-80${i}`,senderName:`Player ${i}`,reactionSenderJid:`80${i}@s.whatsapp.net`});
  const playerHostedStart=await command('.mafia begin');
  assert.equal(playerHostedStart.privateMessages?.length,7);
  assert.equal(playerHostedStart.followUp?.groupMode,'announcement');
  finishMafiaRoleSetup('123@g.us');
  const playerHostedDay=await command('.mafia next');
  assert.match(playerHostedDay.text,/discuss|Town wins|Mafia wins/i);
  assert.equal(playerHostedDay.groupMode,'not_announcement');
  const playerHostedStop=await command('.mafia stop');
  assert.match(playerHostedStop.text,/ended/);
  assert.equal(playerHostedStop.groupMode,'not_announcement');
  await command('.hotpotato start');
  await command('.hotpotato join',{senderId:'wa-811',senderName:'Potato Two'});
  await command('.hotpotato join',{senderId:'wa-812',senderName:'Potato Three'});
  assert.match((await command('.hotpotato begin')).text,/ROUND 1/);
  assert.match((await command('.hotpotato stop')).text,/ended/);
  await command('.starter',{senderId:playerB,senderName:'Audit Bob'});
  await command('.starter');
  const colRes = await command('.cards');
  assert.match(colRes.text,/^\*YOUR DECK\*\n\n1–4 of 4 · Page 1\/1\n\n01 │ .+\n   Lv\.\d+ · HP \d+\/\d+ · ATK \d+/);
  assert.doesNotMatch(colRes.text,/\bID\b/);
  assert.ok(!colRes.text.includes('Credits'));
  assert.ok(!colRes.text.includes('⚔'));
  assert.match((await command('.cardshop')).text,/^\*CARD SHOP\*\nCredits: 250/);
  assert.match((await command('.battledeck 1')).text,/Equipped moves/);
  assert.match((await command('.swap 1 2')).text,/Swapped Deck slot 1/);
  assert.match((await command('.t2col 1 3')).text,/Swapped Deck slot 1/);
  assert.match((await command('.pvp @900',{targetAccountIds:target})).text,/challenged Audit Bob/);
  const before = botState.players[playerB].wallet;
  await command('.pay @900 5',{targetAccountIds:target,hasTargetMention:true});
  assert.equal(botState.players[playerB].wallet,before+5);
  await command('.pay @900 5',{targetAccountIds:[]});
  assert.equal(botState.players[playerB].wallet,before+5);
  await command('.pay @900 5 extra',{targetAccountIds:target,hasTargetMention:true});
  assert.equal(botState.players[playerB].wallet,before+5);
  await command('.daily');
  const wallet = botState.players[playerA].wallet;
  await command('.daily');
  assert.equal(botState.players[playerA].wallet,wallet);
  assert.match((await command('.balance')).text,/Wallet/i);
  assert.ok((await command('.inventory')).text.length);
  assert.ok((await command('.transactions')).text.length);

  const profile = () => botState.players[playerA];
  const previousAge = profile().age;
  assert.equal((await command('.setage 22abc')).status,'error');
  assert.equal(profile().age,previousAge);
  await command('.setage 24');
  assert.equal(profile().age,24);
  assert.match((await command('.afk lunch')).text,/now AFK.*Reason: lunch/);
  assert.ok(profile().afkSince <= Date.now());
  assert.equal(takeAfkReturn(playerB, 'Someone else sent a message'),undefined);
  assert.equal(takeAfkReturn(playerA, '.afk another reason'),undefined);
  profile().afkSince = Date.now() - 125000;
  assert.match(takeAfkReturn(playerA, 'I am back'),/Welcome back.*2m .*Reason: lunch/);
  assert.equal(takeAfkReturn(playerA, 'Second message'),undefined);
  assert.equal(profile().afkReason,undefined);
  assert.equal(profile().afkSince,undefined);
  assert.equal(JSON.parse(readFileSync(join(scratch,'pieck-state.json'),'utf8')).players[playerA].afkReason,undefined);
  await command('.afk reading');
  const comeback = await command('.balance',{source:'simulator'});
  assert.match(comeback.text,/Welcome back.*reading/);
  assert.match(comeback.text,/Wallet/i);
  await command('.afk');
  assert.match((await command('.afk clear')).text,/Welcome back.*No reason given/);
  profile().afkReason = 'Legacy away status';
  assert.match(takeAfkReturn(playerA,'Hi'),/You were AFK\. Reason: Legacy away status/);
  const xp = profile().xp;
  assert.match((await command('.support a problem')).text,/Support Desk/);
  assert.match((await command('.otp',{senderRole:'owner'})).text,/Deploy/);
  assert.match((await command('.test')).text,/Online/i);
  assert.equal(profile().xp,xp);
  const priorWallet = profile().wallet;
  profile().inventory['Audit Test Item'] = 2;
  assert.equal((await command('.buy ticket 0')).status,'error');
  assert.equal((await command('.sell Audit Test Item 3')).status,'error');
  assert.equal((await command('.lottery two')).status,'error');
  assert.equal((await command('.use')).status,'error');
  assert.equal(profile().wallet,priorWallet);
  assert.equal(profile().inventory['Audit Test Item'],2);

  await command('.memories add Likes offline tests');
  assert.match((await command('.mem')).text,/Likes offline tests/);
  await command('.mem del 1wrong');
  assert.equal(botState.aiMemories[playerA].length,1);
  await command('.memories del 1');
  assert.equal(botState.aiMemories[playerA].length,0);

  const moderator = { senderRole:'admin' };
  const previousAntilink = botState.groupSettings.antilink;
  assert.equal((await command('.antilink maybe',moderator)).status,'error');
  assert.equal(botState.groupSettings.antilink,previousAntilink);
  assert.equal((await command('.kick @900',{senderRole:'admin',source:'simulator'})).status,'blocked');

  const qa = await command('.aquiz');
  assert.equal(qa.buttons.length,4);
  const qb = await command('.aquiz',{groupId:'124@g.us'});
  assert.notEqual(qa.buttons[0].command,qb.buttons[0].command);
  assert.deepEqual((await command('.aquiz')).buttons,qa.buttons);
  assert.equal((await command(qa.buttons[0].command,{groupId:'124@g.us'})).status,'error');
  const correct = botState.activeQuizzes['group:123@g.us'].answerIndex;
  assert.match((await command(qa.buttons[correct].command)).text,/Correct/);
  assert.equal((await command(qa.buttons[correct].command)).status,'error');
  assert.ok(botState.activeQuizzes['group:124@g.us']);

  await command('.c4');
  const board = botState.activeConnect4[playerA].board;
  board[5].splice(0,3,1,1,1);
  for (const row of board) row[6] = 2;
  assert.equal((await command('.c4 7')).status,'error');
  assert.equal((await command('.c4 3abc')).status,'error');
  await command('.c4');
  assert.deepEqual(board[5].slice(0,3),[1,1,1]);
  assert.match((await command('.c4 4')).text,/You win/);
  assert.equal(botState.activeConnect4[playerA],undefined);
  await command('.wcg');
  await command('.wcg elric');
  assert.equal((await command('.wcg elric')).status,'error');
  assert.equal((await command('.wcg two words')).status,'error');
  assert.match((await command('.wcg')).text,/Streak: 1/);
  const beforeLoan = profile().loan;
  await command('.loan 999999');
  assert.equal(profile().loan,beforeLoan);
  await command('.loan all');
  assert.ok(profile().loan > beforeLoan && profile().loan <= 10000);
  await command('.repay all');
  assert.equal(profile().loan,0);
  assert.equal((await command('.guilds join missing')).status,'error');
  await command('.guilds join jujutsu high');
  assert.equal(profile().guild,'Jujutsu High');
  const chessXp = profile().xp;
  assert.equal((await command('.chess nonsense')).status,'error');
  assert.equal(profile().xp,chessXp);

  const youtubeSource = 'https://www.youtube.com/watch?v=audit123456';
  const playCache = join(scratch, 'apify-audio-cache');
  const originalFetch = globalThis.fetch;
  const oldKey=process.env.APIFY_API_TOKEN;
  process.env.APIFY_API_TOKEN='fixture-key';
  let youtubeRequests=0, youtubeDownloads=0;
  const ytFixture={contents:{twoColumnSearchResultsRenderer:{primaryContents:{sectionListRenderer:{contents:[{itemSectionRenderer:{contents:[{videoRenderer:{videoId:'audit123456',title:{runs:[{text:'Audit Song'}]},lengthText:{simpleText:'2:30'}}}]}}]}}}}};
  globalThis.fetch=async (url, options)=>{
    if(String(url).startsWith('https://www.youtube.com/youtubei/')){youtubeRequests++;return Response.json(ytFixture);}
    if(String(url).startsWith('https://api.apify.com/v2/acts/')){youtubeDownloads++;assert.equal(JSON.parse(options.body).audioFormat,'m4a');return Response.json({data:{id:'audit',status:'SUCCEEDED',defaultDatasetId:'audit'}});}
    if(String(url).startsWith('https://api.apify.com/v2/datasets/'))return Response.json([{status:'Success',videoId:'audit123456',audioFormat:'m4a',fileSize:13,audioFileUrl:'https://api.apify.com/v2/key-value-stores/audit/records/audio'}]);
    if(String(url)==='https://api.apify.com/v2/key-value-stores/audit/records/audio')return new Response('fixture audio',{headers:{'content-type':'audio/mp4'}});
    throw Error('Unexpected playback fixture request');
  };
  try {
    const xp=profile().xp;
    const match=await command('.play audit song');
    assert.equal(match.handler,'Apify');assert.equal(match.cardLink,youtubeSource);assert.match(match.imageUrl,/audit123456/);
    assert.equal(youtubeDownloads,0);
    const audio=await match.startPendingMedia();assert.ok(audio.path);rmSync(audio.path);
    const cached=await command('.play audit song');const cachedAudio=await cached.startPendingMedia();assert.ok(cachedAudio.path);rmSync(cachedAudio.path);
    assert.equal(youtubeDownloads,1);assert.equal(youtubeRequests,2);assert.equal(profile().xp,xp);
    assert.equal((await command('.play audit song',{source:'simulator'})).handler,'Apify');
  }finally{rmSync(playCache,{recursive:true,force:true});globalThis.fetch=originalFetch;if(oldKey===undefined)delete process.env.APIFY_API_TOKEN;else process.env.APIFY_API_TOKEN=oldKey;}

  assert.match((await command('.ss Jujutsu Kaisen',{source:'simulator'})).text,/Gojo Satoru/);
  const catalogSearch = await command('.ci Gojo Satoru C',{source:'simulator'});
  assert.match(catalogSearch.text,/1 cards · Tier C/);
  assert.equal(catalogSearch.imageUrl,cardArtwork(catalogGojo.id).imageUrl);

  const collection = botState.cardBattle.economy.players[playerA].cards;
  collection.push({id:'variant-ba03b2db-1aeb-4967-8709-d6d0bc2d7cb9',uid:'audit-art',level:5,xp:0});
  const cardCommand = `.card ${collection.length}`;
  const cardDisplay = await command(cardCommand,{source:'simulator'});
  assert.equal(cardDisplay.imageUrl,cardArtwork('variant-ba03b2db-1aeb-4967-8709-d6d0bc2d7cb9').imageUrl);
  assert.equal(cardDisplay.imageBuffer,undefined);
  assert.equal((await command(cardCommand+' moves',{source:'simulator'})).imageUrl,undefined);
  globalThis.fetch = async () => new Response(null,{status:503});
  try {
    const fallback = await command(cardCommand);
    assert.match(fallback.text,/https:\/\/mazoku\.cc\/card\//);
    assert.equal(fallback.imageBuffer,undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }

  const save = join(scratch, 'pieck-state.json');
  flushStateNow();
  const persisted = JSON.parse(readFileSync(save,'utf8'));
  const legacyCard = 'audit-card';
  persisted.auctions = [
    { id:'audit-auction', sellerId:playerA, highestBidderId:playerB, highestBid:10, cardId:legacyCard },
    { id:'unresolved', sellerId:playerA, highestBidderId:'wa-absent', highestBid:15, cardId:'unresolved-card' },
  ];
  writeFileSync(save, JSON.stringify(persisted));
  const migrated = await import('./botEngine.ts?audit-migration');
  assert.deepEqual(migrated.botState.auctions.map(auction => auction.id), ['unresolved']);
  assert.equal(migrated.botState.archivedAuctions[0].id,'audit-auction');
  assert.ok(migrated.botState.players[playerA].cards.includes(legacyCard));
  assert.equal(migrated.botState.players[playerB].wallet,persisted.players[playerB].wallet+10);
  migrated.flushStateNow();
  const reloaded = await import('./botEngine.ts?audit-reload');
  assert.equal(reloaded.botState.players[playerB].wallet,migrated.botState.players[playerB].wallet);
  assert.deepEqual(reloaded.botState.cardBattle,migrated.botState.cardBattle);
} finally {
  hooks.deregister();
  rmSync(scratch,{recursive:true,force:true});
}
console.log('WhatsApp identity, general commands, playback fallback, card art, Gold, saved data and Card Battle regressions passed.');
