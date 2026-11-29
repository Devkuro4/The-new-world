import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { BotReplyPayload } from '../src/shared/botSchema.ts';

export const PARTY_DEFS = {
  impostor: { title: 'Find the Impostor', min: 4, max: 20, action: 'clue <hint> / vote <seat>' },
  redlight: { title: 'Red Light, Green Light', min: 3, max: 30, action: 'move' },
  survival: { title: 'Survival Island', min: 5, max: 20, action: 'gather / shelter / raid <seat> / share <seat> / ally <seat>' },
  wordbomb: { title: 'Word Bomb', min: 3, max: 20, action: 'word <word>' },
  mystery: { title: 'Murder Mystery', min: 5, max: 12, action: 'inspect / accuse <seat>' },
  treasure: { title: 'Treasure Hunt', min: 2, max: 30, action: 'answer <solution> / hint' },
  quizbattle: { title: 'Anime Quiz Battle', min: 2, max: 30, action: 'answer <A/B/C/D>' },
  royale: { title: 'Battle Royale', min: 5, max: 30, action: 'loot / attack <seat> / defend / ally <seat> / heal' },
} as const;
export type PartyKind = keyof typeof PARTY_DEFS;
export const isPartyKind = (s?: string): s is PartyKind => !!s && Object.hasOwn(PARTY_DEFS, s);
export interface PartyMember { id: string; name: string; jid: string; alive: boolean; score: number; hp: number; supplies: number; misses: number; progress: number; weapon: number; allyId?: string }
interface Move { action: string; target?: string; text?: string }
export interface PartyGame {
  sessionId: string; kind: PartyKind; hostId: string; players: PartyMember[]; phase: string; round: number; deadline: number; duration: number; expiresAt: number;
  targetSize: number; moves: Record<string, Move>; used: string[]; turn: number; fragment?: string; secret?: string; culprit?: string; questionOrder?: number[]; question?: number; hintShown?: boolean; rolesPending?: boolean; deliveryPending?: boolean; suspectProfiles?: Array<{location:string; badge:string; item:string}>;
}
export type PartyScores = Record<string, Partial<Record<PartyKind, Record<string, { wins: number; games: number; jid?: string; name?: string }>>>>;
export interface PartyContext { id: string; name: string; jid: string; aliases?: string[]; owner?: boolean }
type Reward = (id: string, amount: number, xp: number, title: string, group: string) => void;
const LOBBY = 300_000, MAX_SESSION = 1_800_000;
const tag = (m?: PartyMember) => m?.jid ? '@' + m.jid.split('@')[0].split(':')[0] : m?.name || 'player';
const tags = (ms: PartyMember[]) => [...new Set(ms.map(m=>m.jid).filter(Boolean))];
const living = (g: PartyGame) => g.players.filter(m=>m.alive);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random()*xs.length)];
const shuffle = <T,>(xs: T[]) => { const out=[...xs]; for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [out[i],out[j]]=[out[j],out[i]];} return out; };
const clean = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ');
const member = (g: PartyGame,c: PartyContext) => g.players.find(m=>m.id===c.id || c.aliases?.includes(m.id) || (!!c.jid && m.jid===c.jid));
const roster = (g: PartyGame) => g.players.map((m,i)=>`${i+1}. ${tag(m)}${m.alive ? '' : ' — out'}${['treasure','quizbattle'].includes(g.kind)?` · ${m.score} pts`:['royale','survival'].includes(g.kind)&&g.phase!=='lobby'?` · ${m.hp} HP · ${m.supplies} supplies${g.kind==='royale'?` · gear ${m.weapon}/3`:``}${m.allyId&&g.players.some(p=>p.id===m.allyId&&p.alive)?` · ally #${g.players.findIndex(p=>p.id===m.allyId)+1}`:``}`:g.kind==='redlight'&&g.phase!=='lobby'?` · ${m.progress}/5`:''}`).join('\n');
const response = (text:string, g?:PartyGame, error=false): BotReplyPayload => ({text, handler:'Party Games', ...(g?{mentions:tags(g.players.filter(m=>text.includes(tag(m)))),partySessionId:g.sessionId}:{}), ...(error?{status:'error' as const}:{})});
const phase = (g:PartyGame, name:string, ms:number, now:number) => {g.phase=name;g.duration=ms;g.deadline=now+ms;g.moves={};};
const words = new Set(fs.readFileSync(new URL('./data/party-words.txt',import.meta.url),'utf8').split(/\r?\n/));
const fragments = ['art','ing','str','ent','ate','ion','pro','con','ter','est','cha','man','per','sta','ous','ver','ble','rea','pla','tri','ack','ind','ight','ash','ear','ame','ore','ant','ine','air'];
const secretWords = ['airport','volcano','library','pizza','guitar','rainbow','telescope','waterfall','desert','hospital','chess','train','piano','dragon','moon','museum','castle','camera','ocean','bicycle','garden','robot','island','coffee','snowman','beach','cinema','clock','mountain','football'];
const riddles = [
 ['I have keys but no locks, space but no room. What am I?','keyboard'], ['The more you take, the more you leave behind.','footsteps','footprints'], ['What gets wetter as it dries?','towel'], ['What has a neck but no head?','bottle'], ['What has cities but no houses and rivers but no water?','map'], ['What can travel around the world while staying in a corner?','stamp','postage stamp'], ['What has many teeth but cannot bite?','comb'], ['What breaks when you say its name?','silence'], ['What has a face and two hands but no arms?','clock'], ['What has one eye but cannot see?','needle'], ['What is full of holes but holds water?','sponge'], ['What goes up but never comes down?','age'], ['What belongs to you but others use it more?','name','your name'], ['What has words but never speaks?','book'], ['What runs but never walks, with a mouth but no voice?','river'], ['What can you catch but not throw?','cold','a cold'], ['What has four wheels and flies?','garbage truck','rubbish truck','trash truck'], ['What kind of room has no doors or windows?','mushroom'], ['What is always in front of you but cannot be seen?','future','the future'], ['What has branches but no leaves, trunk or fruit?','bank'], ['What can fill a room without taking up space?','light'], ['What begins with T, ends with T, and has T inside?','teapot'], ['What has a head and tail but no body?','coin'], ['What is easy to lift but hard to throw?','feather'], ['What goes through towns and hills but never moves?','road']
];
const quizzes = [
 ['Which anime features the Survey Corps?','Attack on Titan','Naruto','Bleach','One Piece'], ['What is Luffy’s dream?','Become Pirate King','Become Hokage','Become a Soul Reaper','Find the Dragon Balls'], ['Which human first discovers Ryuk’s dropped Death Note?','Light Yagami','L','Near','Mello'], ['Which Demon Slayer protagonist initially learns Water Breathing?','Tanjiro Kamado','Gojo Satoru','Edward Elric','Killua Zoldyck'], ['What is the name of Naruto’s village?','Hidden Leaf','Hidden Mist','Hidden Sand','Hidden Cloud'], ['Who is Edward Elric’s brother?','Alphonse','Roy','Alex','Ling'], ['What is the name of the school in My Hero Academia?','U.A. High','Karasuno','Jujutsu High','Ouran Academy'], ['Which character is a telepath in Spy x Family?','Anya','Loid','Yor','Bond'], ['What sport is central to Haikyu!!?','Volleyball','Basketball','Football','Tennis'], ['Who is the main protagonist of Solo Leveling?','Sung Jinwoo','Sung Il-Hwan','Go Gunhee','Baek Yoonho'], ['What is the name of Ichigo’s sword?','Zangetsu','Senbonzakura','Kyoka Suigetsu','Wado Ichimonji'], ['Which anime follows a group of bounty hunters aboard the Bebop?','Cowboy Bebop','Trigun','Outlaw Star','Black Lagoon'], ['What type of creature is Pochita?','Devil','Titan','Ghoul','Hollow'], ['Who is Gon’s best friend in Hunter x Hunter?','Killua','Hisoka','Chrollo','Meruem'], ['Which anime features a notebook that can kill people?','Death Note','Monster','Psycho-Pass','Erased'], ['What is the name of the alchemist known as the Flame Alchemist?','Roy Mustang','Edward Elric','Van Hohenheim','Scar'], ['Which character has the nickname One Punch Man?','Saitama','Genos','Garou','Bang'], ['Which character is a ghoul with a distinctive eye patch?','Ken Kaneki','Eren Yeager','Kakashi Hatake','Shoto Todoroki'], ['Which anime follows a mage named Frieren?','Frieren: Beyond Journey’s End','Black Clover','Fairy Tail','Magi'], ['Who is the captain of the Straw Hat Pirates?','Monkey D. Luffy','Roronoa Zoro','Nami','Sanji'], ['What is the name of the power system in Hunter x Hunter?','Nen','Chakra','Haki','Reiatsu'], ['Which anime features the character Subaru Natsuki?','Re:Zero','Sword Art Online','Overlord','KonoSuba'], ['Which game world traps Kirito and Asuna?','Sword Art Online','Gun Gale Online','Alfheim Online','Underworld'], ['What is Goku’s Saiyan name?','Kakarot','Vegeta','Bardock','Raditz'], ['What is the name of Gojo’s student with the Ten Shadows technique?','Megumi Fushiguro','Yuji Itadori','Yuta Okkotsu','Toge Inumaki'], ['Which anime opening is Gurenge by LiSA?','Demon Slayer','Jujutsu Kaisen','Bleach','Attack on Titan'], ['Unravel by TK is the first opening of which anime?','Tokyo Ghoul','Death Note','Naruto','Black Clover'], ['A Cruel Angel’s Thesis opens which anime?','Neon Genesis Evangelion','Cowboy Bebop','Code Geass','Trigun'], ['Which anime has the opening song The Hero!! by JAM Project?','One Punch Man','My Hero Academia','One Piece','Hunter x Hunter'], ['Who uses the technique called Rasengan?','Naruto Uzumaki','Ichigo Kurosaki','Gon Freecss','Eren Yeager'], ['Which hero can extend his body like rubber?','Monkey D. Luffy','Izuku Midoriya','Yusuke Urameshi','Sung Jinwoo'], ['Who is known for using a power called Infinity?','Satoru Gojo','Katsuki Bakugo','Sasuke Uchiha','Levi Ackerman'], ['Which character is known for saying Believe it! in the English dub?','Naruto Uzumaki','Edward Elric','Shinji Ikari','Saitama']
];
// Question option order is persisted alongside each question so restarts do not change the answer.
const questionData = (g:PartyGame) => {
  const q=(g.kind==='treasure'?riddles:quizzes)[g.question!];
  if(g.kind==='treasure') return {prompt:q[0],answers:q.slice(1)};
  const order=g.questionOrder!;return {prompt:q[0]+'\n'+order.map((n,i)=>`${'ABCD'[i]}. ${q[n+1]}`).join('\n'),answers:['ABCD'[order.indexOf(0)].toLowerCase()]};
};
const clues = [
 {scene:'A curator was found dead inside a locked mansion study. The rare jewel on display has vanished.', evidence:['A security recording narrowed the suspect’s last known area to {location}.','A witness saw a {badge} badge near the study.','A forensic match was found on a {item}.']},
 {scene:'A detective was found dead in a quiet theatre after rehearsal.', evidence:['An usher remembers the suspect coming from {location}.','A damaged security camera captured a {badge} badge.','A trace on a {item} matches the evidence.']},
 {scene:'A scientist was found dead in an isolated research station.', evidence:['The station access log shows the suspect was last in {location}.','A witness identified a {badge} badge.','A recovered trace links the incident to a {item}.']},
];
function makeSuspects(g:PartyGame){
  const locations=['the hall','the office','the courtyard'];const badges=['red','blue','green','gold'];const items=['glove','notebook','scarf'];
  const profiles=shuffle(locations.flatMap(location=>badges.map(badge=>({location,badge,item:pick(items)}))));
  g.suspectProfiles=profiles.slice(0,g.players.length);
}
const suspectRoster=(g:PartyGame)=>g.players.map((m,i)=>{const p=g.suspectProfiles![i];return `${i+1}. ${tag(m)} — ${p.location}, ${p.badge} badge, ${p.item}${m.alive?'':' (out)'}`;}).join('\n');
const clueText=(g:PartyGame,i:number)=>{const p=g.suspectProfiles![g.players.findIndex(m=>m.id===g.culprit)];return clues[g.question!].evidence[i].replaceAll('{location}',p.location).replaceAll('{badge}',p.badge).replaceAll('{item}',p.item);};
export function partyClock(g?:PartyGame){return g?.deadline;}
export function deferPartyClock(games:Record<string,PartyGame>,group:string,previous?:number,save:()=>void=()=>{}){
  const g=games[group]; if(!g||g.deadline===previous)return ()=>{};
  const deadline=Date.now()+g.duration+45_000;g.deadline=deadline;g.deliveryPending=true;save();
  return ()=>{if(games[group]===g&&g.deadline===deadline){g.deadline=Date.now()+g.duration;g.deliveryPending=false;save();}};
}
export function createPartyEngine(games:Record<string,PartyGame>, scores:PartyScores, reward:Reward, prefix:()=>string){
  const command=(g:PartyGame,s:string)=>`${prefix()}${g.kind} ${s}`;
  function finish(group:string,g:PartyGame,winners:PartyMember[],reason:string){
    delete games[group];
    const groupScores=scores[group]??={};
    const board=groupScores[g.kind]??={};
    for(const m of g.players){const row=board[m.id]??={wins:0,games:0};row.jid=m.jid||row.jid;row.name=m.name;row.games++;if(winners.includes(m)){row.wins++;reward(m.id,250,20,PARTY_DEFS[g.kind].title,group);}}
    return response(`${reason}\n\n*${PARTY_DEFS[g.kind].title.toUpperCase()} — GAME OVER*\n${winners.length?`🏆 ${winners.map(tag).join(', ')} ${winners.length===1?'wins':'win'}!\nReward: 250 coins + 20 XP each.`:'No winner this time.'}`,g);
  }
  function top(g:PartyGame){const ms=living(g);const n=Math.max(0,...ms.map(m=>m.score));return n>0?ms.filter(m=>m.score===n):[];}
  function nextWord(g:PartyGame,now:number,advance=true){
    if(advance){for(let i=1;i<=g.players.length;i++){const n=(g.turn+i)%g.players.length;if(g.players[n].alive){g.turn=n;break;}}}
    g.fragment=pick(fragments);phase(g,'word',10_000,now);g.round++;
    return `💣 *WORD BOMB*\n${tag(g.players[g.turn])}, your letters: *${g.fragment.toUpperCase()}*\n10 seconds · ${command(g,'word <word>')}`;
  }
  function nextQuestion(g:PartyGame,now:number){
    const available=(g.kind==='treasure'?riddles:quizzes).map((_,i)=>i).filter(i=>!g.used.includes(String(i)));
    g.question=pick(available);g.hintShown=false;g.used.push(String(g.question));g.questionOrder=shuffle([0,1,2,3]);g.round++;phase(g,'question',30_000,now);
    return `*${PARTY_DEFS[g.kind].title.toUpperCase()} — ${g.round}/5*\n\n${questionData(g).prompt}\n\n30 seconds · ${command(g,g.kind==='treasure'?'answer <solution>':'answer <A/B/C/D>')}${g.kind==='treasure'?`\nNeed a clue? ${command(g,'hint')}`:''}`;
  }
  function roundPrompt(g:PartyGame,now:number){g.round++;phase(g,'action',30_000,now);return `*${PARTY_DEFS[g.kind].title.toUpperCase()} — ROUND ${g.round}/10*\n\n${roster(g)}\n\n30 seconds · ${command(g,PARTY_DEFS[g.kind].action)}\nOne action per round.`;}
  function start(group:string,g:PartyGame,now:number){
    g.expiresAt=now+MAX_SESSION;
    if(g.kind==='impostor'||g.kind==='mystery'){
      if(g.players.some(m=>!m.jid)){delete games[group];return response('Could not verify every player’s private chat. Start again in WhatsApp.',g,true);}
      g.culprit=pick(g.players).id;g.rolesPending=true;g.round=1;
      if(g.kind==='impostor'){
        g.secret=pick(secretWords);phase(g,'clue',60_000,now);
        return {...response(`🕵️ *FIND THE IMPOSTOR*\nRoles are being delivered privately. Give one short clue without revealing the secret word.\n60 seconds · ${command(g,'clue <hint>')}\n\n${roster(g)}`,g),privateMessages:g.players.map(m=>({jid:m.jid,text:m.id===g.culprit?'You are the IMPOSTOR. You do not know the secret word. Blend in with a plausible clue.':`You are a civilian. Secret word: *${g.secret}*. Give a hint, not the word.`}))};
      }
      g.question=pick(clues.map((_,i)=>i));makeSuspects(g);phase(g,'investigate',45_000,now);
      return {...response(`🔎 *MURDER MYSTERY*\n${clues[g.question].scene}\n\nEvidence 1: ${clueText(g,0)}\n\n45 seconds · ${command(g,'inspect')}\n\n*Suspects*\n${suspectRoster(g)}`,g),privateMessages:g.players.map(m=>({jid:m.jid,text:m.id===g.culprit?'You are the culprit. Keep your role secret and try to misdirect the investigation.':'You are an investigator. Study the public evidence, discuss it and accuse the culprit.'}))};
    }
    if(g.kind==='wordbomb'){g.turn=Math.floor(Math.random()*g.players.length);return response(nextWord(g,now,false),g);}
    if(g.kind==='redlight'){g.round=1;phase(g,'green',3000+Math.floor(Math.random()*3000),now);return response(`🟢 GREEN LIGHT!\n${command(g,'move')} — reach 5 moves to win. Only one move per green light.`,g);}
    if(g.kind==='quizbattle'||g.kind==='treasure')return response(nextQuestion(g,now),g);
    return response(roundPrompt(g,now),g);
  }
  function markMisses(g:PartyGame){const out:PartyMember[]=[];for(const m of living(g)){if(g.moves[m.id])m.misses=0;else if(++m.misses>=2){m.alive=false;out.push(m);}}return out.length?`\nInactive: ${out.map(tag).join(', ')} eliminated.`:'';}
  function voteResult(group:string,g:PartyGame){
    const inactive=markMisses(g);const culprit=g.players.find(m=>m.id===g.culprit)!;const others=living(g).filter(m=>m.id!==g.culprit);
    const totals:Record<string,number>={};for(const m of living(g)){const t=g.moves[m.id]?.target;if(t&&living(g).some(p=>p.id===t))totals[t]=(totals[t]||0)+1;}
    const highest=Math.max(0,...Object.values(totals));const leaders=Object.keys(totals).filter(id=>totals[id]===highest);const caught=!culprit.alive||(highest>0&&leaders.length===1&&leaders[0]===culprit.id);
    return finish(group,g,caught?others:culprit.alive?[culprit]:[],`${caught?'The culprit was exposed!':'The vote failed to expose the culprit.'}\n${tag(culprit)} was the ${g.kind==='impostor'?'impostor':'culprit'}.${g.secret?` Secret word: *${g.secret}*.`:''}${inactive}`);
  }
  function resolveAction(group:string,g:PartyGame,now:number){
    const inactive=markMisses(g);const ms=living(g);const damage:Record<string,number>={};const heal:Record<string,number>={};const lines:string[]=[];
    const hit=(id:string,n:number)=>{damage[id]=(damage[id]||0)+n;};
    const unlink=(m:PartyMember)=>{const old=ms.find(p=>p.id===m.allyId);if(old?.allyId===m.id)delete old.allyId;delete m.allyId;};
    for(const m of ms){if(m.allyId&&!ms.some(p=>p.id===m.allyId&&p.allyId===m.id))delete m.allyId;}
    for(const m of ms){const t=ms.find(p=>p.id===g.moves[m.id]?.target);if(g.moves[m.id]?.action==='ally'&&t&&g.moves[t.id]?.action==='ally'&&g.moves[t.id]?.target===m.id&&m.id<t.id){unlink(m);unlink(t);m.allyId=t.id;t.allyId=m.id;lines.push(`${tag(m)} and ${tag(t)} formed an alliance.`);}}
    for(const m of ms){const move=g.moves[m.id];if(move&&['attack','raid'].includes(move.action)&&m.allyId&&m.allyId===move.target){const t=ms.find(p=>p.id===m.allyId);lines.push(`${tag(m)} betrayed ${tag(t)}!`);unlink(m);}}
    for(const m of ms){const move=g.moves[m.id];const a=move?.action||'idle';const t=ms.find(p=>p.id===move?.target);
      if(g.kind==='survival'){
        if(a==='gather'){m.supplies+=2;lines.push(`${tag(m)} gathered supplies.`);}
        if(a==='shelter'){heal[m.id]=12;}
        if(a==='share'&&t&&m.supplies>0){m.supplies--;t.supplies++;lines.push(`${tag(m)} shared supplies with ${tag(t)}.`);}
        if(a==='ally'&&m.allyId){heal[m.id]=10;m.supplies++;}
        if(a==='raid'&&t){hit(t.id,g.moves[t.id]?.action==='shelter'?8:20);if(t.supplies>0){t.supplies--;m.supplies++;}lines.push(`${tag(m)} raided ${tag(t)}.`);}
        if(m.supplies>0)m.supplies--;else hit(m.id,15);
      }else{
        if(a==='loot'){m.supplies++;m.weapon=Math.min(3,m.weapon+1);lines.push(`${tag(m)} looted gear.`);}
        if(a==='heal'&&m.supplies>0){m.supplies--;heal[m.id]=25;}
        if(a==='attack'&&t){const allied=g.moves[t.id]?.action==='ally'&&g.moves[t.id]?.target===m.id;hit(t.id,Math.max(5,(15+m.weapon*8)*(g.moves[t.id]?.action==='defend'?0.4:allied?0.7:1)));lines.push(`${tag(m)} attacked ${tag(t)}.`);}
        if(a==='ally'&&m.allyId){heal[m.id]=8;}
      }
    }
    const event=g.kind==='survival'?pick(['Storm','Wild animals','Heatwave','Calm weather']):'The arena closes in';
    for(const m of ms){const a=g.moves[m.id]?.action;hit(m.id,g.kind==='survival'?(event==='Calm weather'?0:a==='shelter'?2:10):Math.max(5,g.round*3));m.hp=Math.max(0,Math.min(100,Math.round(m.hp+(heal[m.id]||0)-(damage[m.id]||0))));if(!m.hp)m.alive=false;}
    const survivors=living(g);const result=`*Round ${g.round} results*\n${event}.\n${lines.slice(0,15).join('\n')}${lines.length>15?`\n+${lines.length-15} other actions`:''}${inactive}`;
    if(survivors.length<=1||g.round>=10){const max=Math.max(0,...survivors.map(m=>m.hp));return finish(group,g,survivors.filter(m=>m.hp===max),`${result}\n\n${roster(g)}`);}
    return response(`${result}\n\n${roundPrompt(g,now)}`,g);
  }
  function advance(group:string,g:PartyGame,now:number):BotReplyPayload{
    if(g.phase==='lobby'){if(g.players.length< PARTY_DEFS[g.kind].min){delete games[group];return response('⌛ Lobby expired: not enough players.',g);}return start(group,g,now);}
    if(now>=g.expiresAt){delete games[group];return response(`⌛ ${PARTY_DEFS[g.kind].title} ended: session time limit.`,g);}
    if(g.rolesPending||g.deliveryPending){delete games[group];return response('⌛ Game message delivery could not be confirmed in time. Game cancelled.',g);}
    if(g.phase==='word'){const m=g.players[g.turn];m.alive=false;if(living(g).length<=1)return finish(group,g,living(g),`💥 ${tag(m)} ran out of time.`);return response(`💥 ${tag(m)} ran out of time.\n\n${nextWord(g,now)}`,g);}
    if(g.phase==='green'){const inactive=markMisses(g);if(living(g).length<=1){const survivors=living(g);return finish(group,g,survivors.filter(m=>m.progress>0),'The other players were eliminated.'+inactive);}phase(g,'red',3000+Math.floor(Math.random()*3000),now);return response('🔴 RED LIGHT!\nDo not move.'+inactive,g);}
    if(g.phase==='red'){if(g.round>=12){const ms=living(g);const best=Math.max(0,...ms.map(m=>m.progress));return finish(group,g,best?ms.filter(m=>m.progress===best):[],'Time is up.');}g.round++;phase(g,'green',3000+Math.floor(Math.random()*3000),now);return response(`🟢 GREEN LIGHT!\n${command(g,'move')} — one move per green light.`,g);}
    if(g.phase==='question'){const answer=questionData(g).answers[0];const inactive=markMisses(g);if(g.round>=5||!living(g).length)return finish(group,g,top(g),`Answer: ${answer.toUpperCase()}.${inactive}`);return response(`Time is up! Answer: ${answer.toUpperCase()}.${inactive}\n\n${nextQuestion(g,now)}`,g);}
    if(g.phase==='clue'){const inactive=markMisses(g);const culprit=g.players.find(m=>m.id===g.culprit)!;if(!culprit.alive)return finish(group,g,living(g),'The impostor was inactive.'+inactive);if(living(g).length<3)return finish(group,g,[],'Not enough active players.'+inactive);phase(g,'vote',60_000,now);return response(`🗳️ Who is the impostor?${inactive}\n${roster(g)}\n60 seconds · ${command(g,'vote <seat>')}`,g);}
    if(g.phase==='investigate'){const inactive=markMisses(g);if(!living(g).some(m=>m.id===g.culprit))return finish(group,g,living(g),'The culprit was inactive.'+inactive);if(g.round<2){g.round++;phase(g,'investigate',45_000,now);return response(`🔎 Evidence ${g.round}: ${clueText(g,g.round-1)}${inactive}\n\n${suspectRoster(g)}\n45 seconds · ${command(g,'inspect')}`,g);}phase(g,'vote',60_000,now);return response(`🔎 Final evidence: ${clueText(g,2)}${inactive}\n\n${suspectRoster(g)}\n60 seconds · ${command(g,'accuse <seat>')}`,g);}
    if(g.phase==='vote')return voteResult(group,g);
    return resolveAction(group,g,now);
  }
  function handle(group:string,kind:PartyKind,args:string[],c:PartyContext,now=Date.now()):BotReplyPayload{
    const a=(args[0]||'status').toLowerCase(), raw=args.slice(1).join(' '), def=PARTY_DEFS[kind];let g=games[group];
    if(a==='leaderboard'||a==='lb'){
      const board=scores[group]?.[kind]||{};const rows=Object.entries(board).sort((a,b)=>b[1].wins-a[1].wins||a[1].games-b[1].games).slice(0,10);
      const jid=(id:string)=>board[id]?.jid||(id.startsWith('wa-lid-')?id.slice(7)+'@lid':/^wa-\d+$/.test(id)?id.slice(3)+'@s.whatsapp.net':'');
      return {...response(`*${def.title.toUpperCase()} — LEADERBOARD*\n\n${rows.length?rows.map(([id,r],i)=>`${i+1}. ${jid(id)?'@'+jid(id).split('@')[0]:r.name||(id==='owner-kuro'?'Owner':'Player')} — ${r.wins} wins / ${r.games} games`).join('\n'):'No completed games yet.'}`),mentions:rows.map(([id])=>jid(id)).filter(Boolean)};
    }
    if(a==='start'){
      if(g)return response(`A ${PARTY_DEFS[g.kind].title} game is already active.`,g,true);
      const requested=Number(raw);const size=raw?requested:def.min;
      if(!Number.isInteger(size)||size<def.min||size>def.max)return response(`Choose ${def.min}–${def.max} players: ${prefix()}${kind} start <count>.`,undefined,true);
      g=games[group]={sessionId:randomUUID(),kind,hostId:c.id,players:[],phase:'lobby',round:0,deadline:now+LOBBY,duration:LOBBY,expiresAt:now+LOBBY,targetSize:size,moves:{},used:[],turn:0};
      g.players.push({id:c.id,name:c.name,jid:c.jid,alive:true,score:0,hp:100,supplies:2,misses:0,progress:0,weapon:0});
      return response(`*${def.title.toUpperCase()} — LOBBY*\nHost: Pieck\n${tag(g.players[0])} created the lobby.\n1/${size} players · auto-start at ${size}.\n5 minutes · ${command(g,'join')}\nCreator can ${command(g,'begin')} at ${def.min}+ players.`,g);
    }
    if(!g||g.kind!==kind)return response(`No ${def.title} game here. ${prefix()}${kind} start [count]`,undefined,true);
    const m=member(g,c);const host=!!m&&m.id===g.hostId;
    if(a==='stop'||a==='end'){if(!host&&!c.owner)return response('Only the lobby creator or bot owner can end this game.',undefined,true);delete games[group];return response(`🛑 ${def.title} ended.`);}
    if(a==='join'&&m)return response("You've already joined this game.",undefined,true);
    if(now>=g.deadline||now>=g.expiresAt)return advance(group,g,now);
    if(a==='join'){
      if(g.phase!=='lobby')return response('The game has already started.',undefined,true);
      if(g.players.length>=def.max)return response('Lobby is full.',undefined,true);
      g.players.push({id:c.id,name:c.name,jid:c.jid,alive:true,score:0,hp:100,supplies:2,misses:0,progress:0,weapon:0});
      if(g.players.length>=g.targetSize)return start(group,g,now);
      return response(`✅ ${tag(g.players.at(-1))} joined.\n${g.players.length}/${g.targetSize} players.\n\n${roster(g)}`,g);
    }
    if(a==='begin'){if(!host&&!c.owner)return response('Only the lobby creator or bot owner can begin.',undefined,true);if(g.phase!=='lobby'||g.players.length<def.min)return response(`An open lobby with at least ${def.min} players is required.`,undefined,true);return start(group,g,now);}
    if(a==='status'||a==='help')return response(`*${def.title.toUpperCase()}*\n${g.phase.toUpperCase()} · ${Math.max(0,Math.ceil((g.deadline-now)/1000))}s left\n\n${g.kind==='mystery'&&g.suspectProfiles?suspectRoster(g):roster(g)}${g.phase==='word'?`\nCurrent letters: ${g.fragment!.toUpperCase()} · ${tag(g.players[g.turn])}`:g.phase==='question'?`\n\n${questionData(g).prompt}`:''}\n\n${command(g,def.action)}`,g);
    if(!m?.alive||g.phase==='lobby')return response('Only active players can act after the game starts.',undefined,true);
    if(g.rolesPending||g.deliveryPending)return response('Wait for Pieck’s next game message before acting.',undefined,true);
    const target=()=>{if(!/^\d{1,2}$/.test(raw.trim()))return undefined;const t=g.players[Number(raw)-1];return t?.alive&&t!==m?t:undefined;};
    if(g.phase==='word'&&a==='word'){
      if(g.players[g.turn]!==m)return response('It is not your turn.',undefined,true);
      const word=raw.toLowerCase().trim();if(!/^[a-z]{3,40}$/.test(word)||!word.includes(g.fragment!)||!words.has(word)||g.used.includes(word))return response(`Use an unused dictionary word containing ${g.fragment!.toUpperCase()}.`,undefined,true);
      g.used.push(word);return response(`✅ ${word}\n\n${nextWord(g,now)}`,g);
    }
    if(g.kind==='redlight'&&a==='move'){
      if(g.phase==='red'){m.alive=false;if(living(g).length<=1)return finish(group,g,living(g),`🔴 ${tag(m)} moved on red.`);return response(`❌ ${tag(m)} moved on red and is out.`,g);}
      if(g.moves[m.id])return response('You already moved on this green light.',undefined,true);
      g.moves[m.id]={action:a};m.progress++;if(m.progress>=5)return finish(group,g,[m],`${tag(m)} crossed the finish line.`);return response(`✅ ${tag(m)} moved. ${m.progress}/5`,g);
    }
    if(g.phase==='question'&&kind==='treasure'&&a==='hint'){
      if(g.hintShown)return response('The clue has already been revealed.',undefined,true);
      g.hintShown=true;const answer=questionData(g).answers[0];return response(`🔎 Hidden clue: starts with *${answer[0].toUpperCase()}* · ${answer.replace(/ /g,'').length} letters.`,undefined);
    }
    if(g.phase==='question'&&a==='answer'){
      const value=clean(raw);if(!value||value.length>100)return response('Enter an answer.',undefined,true);
      if(g.moves[m.id])return response('You already answered this question.',undefined,true);
      if(g.kind==='quizbattle'&&!/^[abcd]$/.test(value))return response('Choose A, B, C or D.',undefined,true);
      g.moves[m.id]={action:a};if(questionData(g).answers.map(clean).includes(value.replace(/^an? /,''))||questionData(g).answers.map(clean).includes(value)){
        m.score++;m.misses=0; // A fast correct answer should not penalize others who had no time to respond.
        if(g.round>=5)return finish(group,g,top(g),`✅ ${tag(m)} answered correctly!`);
        return response(`✅ ${tag(m)} answered correctly!\n\n${nextQuestion(g,now)}`,g);
      }
      if(living(g).every(p=>g.moves[p.id]))return advance(group,g,now);
      return response('Incorrect. Wait for the next question.',undefined,true);
    }
    if(g.moves[m.id])return response('You already acted this round.',undefined,true);
    if(g.phase==='clue'&&a==='clue'){
      if(!raw.trim()||raw.length>80)return response('Give a short clue, at most 80 characters.',undefined,true);
      // Never let an impostor probe the secret word via validation errors.
      if(m.id!==g.culprit&&clean(raw).includes(g.secret!))return response('Give a hint without saying the secret word.',undefined,true);
      g.moves[m.id]={action:a,text:raw};if(living(g).every(p=>g.moves[p.id])){const next=advance(group,g,now);return {...next,text:`💬 ${tag(m)}: ${raw}\n\n${next.text}`,mentions:[...new Set([m.jid,...(next.mentions||[])].filter(Boolean))]};}
      return response(`💬 ${tag(m)}: ${raw}`,g);
    }
    if(g.phase==='investigate'&&a==='inspect'){g.moves[m.id]={action:a};if(living(g).every(p=>g.moves[p.id]))return advance(group,g,now);return response('Evidence examined. Discuss your suspicions.',undefined);}
    if(g.phase==='vote'&&a===(kind==='mystery'?'accuse':'vote')){const t=target();if(!t)return response('Choose another living player by seat number.',undefined,true);g.moves[m.id]={action:a,target:t.id};if(living(g).every(p=>g.moves[p.id]))return voteResult(group,g);return response(`🗳️ Vote recorded (${Object.keys(g.moves).length}/${living(g).length}).`);}
    if(g.phase==='action'){
      const allowed=kind==='survival'?['gather','shelter','raid','share','ally']:['loot','attack','defend','ally','heal'];if(!allowed.includes(a))return response(`Use ${command(g,def.action)}.`,undefined,true);
      const targeted=['raid','share','attack','ally'].includes(a);const t=targeted?target():undefined;if(targeted&&!t)return response('Choose another living player by seat number.',undefined,true);
      if(['share','heal'].includes(a)&&m.supplies<=0)return response('You have no supplies.',undefined,true);
      g.moves[m.id]={action:a,target:t?.id};if(living(g).every(p=>g.moves[p.id]))return resolveAction(group,g,now);return response(`✅ Action locked (${Object.keys(g.moves).length}/${living(g).length}).`);
    }
    return response(`Use ${command(g,def.action)} or ${command(g,'status')}.`,undefined,true);
  }
  return {handle,tick(now=Date.now()){return Object.entries(games).filter(([,g])=>now>=g.deadline||now>=g.expiresAt).map(([group,g])=>({group,reply:advance(group,g,now)}));}};
}
