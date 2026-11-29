const {randomUUID}=require('node:crypto');
const B=require('./battle.cjs'),R=require('./registry.cjs'),M=require('./moves.cjs');
const TIMEOUT=600000;
const TOWER_VERSION='tower-rework-v2';
const FLOOR_RANKS=['E','E','D','D','C','B','B','A','A','S'];
const FLOOR_MIN_LEVELS=[6,10,15,20,28,35,42,50,60,72];
const FLOORS=Object.freeze([1,2,2,3,3,3,3,4,4,5].map((count,i)=>Object.freeze({
  floor:i+1,
  count,
  rank:FLOOR_RANKS[i],
  minLevel:FLOOR_MIN_LEVELS[i],
  difficulty:i===4?'Boss':i===8?'Elite':i===9?'Final Boss':'Normal',
})));
const towerBadge=(highestFloor,clears)=>{
  if(clears>0||highestFloor>=10)return 'S-Rank Sovereign';
  if(highestFloor>=9)return 'A-Rank Elite';
  if(highestFloor>=7)return 'B-Rank Vanguard';
  if(highestFloor>=5)return 'C-Rank Guardian Slayer';
  if(highestFloor>=3)return 'D-Rank Explorer';
  if(highestFloor>=1)return 'E-Rank Challenger';
  return 'Unranked';
};
const day=now=>new Date(now+3600000).toISOString().slice(0,10);
const closed=b=>['ended','cancelled'].includes(b.phase);
class CardTower {
 constructor({state={},now=Date.now,random=Math.random,canBattle=()=>true,getDeck,reward=(r,cleared)=>({credits:cleared?1500:r.cleared*100,ascensionCores:cleared?10:Math.floor(r.cleared/2)})}={}){this.state=state;state.outbox??={};if(state.version!==TOWER_VERSION){state.attempts={};state.runs={};state.version=TOWER_VERSION;}for(const k of ['attempts','runs','records'])state[k]??={};Object.assign(this,{now,random,canBattle,getDeck,reward});}
 active(player){return Object.values(this.state.runs).find(r=>r.player===player);}
 record(player){const rec=Object.hasOwn(this.state.records,player)?this.state.records[player]:{highestFloor:0,clears:0};return {highestFloor:rec.highestFloor||0,clears:rec.clears||0,badge:towerBadge(rec.highestFloor||0,rec.clears||0)};}
 info(player){const attempt=Object.hasOwn(this.state.attempts,player)?this.state.attempts[player]:null,run=this.active(player),today=day(this.now());return {floors:FLOORS,active:!!run,activeFloor:run?.floor,available:attempt?.day!==today&&!run,usedToday:attempt?.day===today,cleared:attempt?.day===today&&attempt.cleared,record:this.record(player)};}
 start(group,player){this.sweep();const running=this.active(player);if(running){if(running.group!==group)throw Error('Your Tower run is active in another group');return this.advance(running);}const attempt=this.state.attempts[player];if(attempt?.day===day(this.now()))throw Error('Daily Tower attempt already used. Come back tomorrow.');if(!this.canBattle(player))throw Error('Finish your current Wild or PvP battle before entering the Tower');if(!this.getDeck)throw Error('Deck provider required');const cards=structuredClone(this.getDeck(player));const r={id:randomUUID(),player,group,day:day(this.now()),floor:1,cleared:0,enemiesDefeated:0,bossUsed:[],awaitingNext:false,battle:null};r.battle=this.makeBattle(r,cards);Object.defineProperty(this.state.attempts,player,{value:{day:r.day,cleared:false},enumerable:true,writable:true,configurable:true});this.state.runs[r.id]=r;return this.advance(r);}
 makeBattle(r,cards){const f=FLOORS[r.floor-1],roster=R.towerList(),boss=r.floor===5||r.floor===10;const avg=Math.round(cards.reduce((s,c)=>s+c.level,0)/cards.length);const enemies=Array.from({length:f.count},(_,i)=>{const isBoss=boss&&i===f.count-1;const poolStart=Math.min(roster.length-1,Math.max(0,(r.floor-1)*2));const poolEnd=Math.min(roster.length,poolStart+6);const candidates=roster.slice(poolStart,poolEnd);const id=candidates[Math.min(candidates.length-1,Math.floor(this.random()*candidates.length))].id;const floorBase=f.minLevel+(isBoss?4:r.floor===9?2:0);const scaled=Math.round(avg*(0.65+r.floor*0.06)+(isBoss?8:r.floor===9?4:0));const level=Math.max(floorBase,Math.min(100,scaled));const pool=M.available(id,level),loadout=M.initial(id,level);if(isBoss){const ult=pool.find(m=>m.category==='ultimate');if(ult)loadout.push(ult.id);const heal=pool.filter(m=>m.category==='healing').at(-1);const slot=loadout.findIndex(x=>pool.find(m=>m.id===x).category==='healing');if(heal&&slot>=0)loadout[slot]=heal.id;}return {id,level,uid:`${r.id}:${r.floor}:${i}`,loadout,towerMonster:true,towerBoss:isBoss};});const battle=B.createBattle([{id:r.player,cards},{id:'tower:'+r.id,ai:true,cards:enemies}],{mode:'tower',now:this.now()});battle.towerFloor=r.floor;return battle;}
 advance(r){const events=[];while(true){let steps=0;while(!closed(r.battle)&&r.battle.sides[r.battle.turn].ai){if(++steps>20)throw Error('AI loop limit');const b=r.battle,s=b.sides[b.turn],c=s.cards[s.active];if(b.phase==='action'&&c.towerBoss&&c.hp>0&&c.hp<=c.stats.HP*.35&&!r.bossUsed.includes(c.uid)){const amount=Math.min(c.stats.HP-c.hp,Math.round(c.stats.HP*.2));c.hp+=amount;r.bossUsed.push(c.uid);events.push({type:'bossRecovery',card:c.uid,amount});}r.battle=B.action(b,s.id,B.aiAction(b),{random:this.random,now:this.now()});events.push(...r.battle.events);}
 if(!closed(r.battle))return {floor:r.floor,battle:structuredClone(r.battle),events,outcome:null};const b=r.battle,win=b.phase==='ended'&&b.winner===r.player;const xp=b.phase==='ended'?B.rewards(b)[0].xp:[];r.enemiesDefeated+=b.sides[1].cards.filter(c=>c.hp===0).length;this.state.outbox[`${r.id}:floor:${r.floor}`]={id:`${r.id}:floor:${r.floor}`,kind:'floorXP',player:r.player,group:r.group,floor:r.floor,xp};if(win){r.cleared++;const rec=this.state.records[r.player]??={highestFloor:0,clears:0};if(r.floor>rec.highestFloor)rec.highestFloor=r.floor;events.push({type:'floorCleared',floor:r.floor,dialogue:'The show goes on!',xp});}if(!win||r.floor===10){const outcome=this.finish(r,win&&r.floor===10);return {floor:r.floor,battle:structuredClone(b),events,outcome};}r.awaitingNext=true;return {floor:r.floor,battle:structuredClone(b),events,outcome:null,awaitingNext:true};}}
 next(group,player){this.sweep();const r=this.active(player);if(!r||r.group!==group)throw Error('No active Tower run here');if(!r.awaitingNext)throw Error('Clear the current floor first');const cards=r.battle.sides[0].cards.map(c=>({uid:c.uid,id:c.id,level:c.level,loadout:c.loadout,hp:c.hp}));r.floor++;r.awaitingNext=false;r.battle=this.makeBattle(r,cards);return {floor:r.floor,battle:structuredClone(r.battle),events:[{type:'floorIncoming',floor:r.floor}],outcome:null};}
 act(group,player,cmd){this.sweep();const r=this.active(player);if(!r||r.group!==group)throw Error('No active Tower run here');if(r.awaitingNext)throw Error('Use .next to proceed to the next floor');r.battle=B.action(r.battle,player,cmd,{random:this.random,now:this.now()});const events=[...r.battle.events];const result=this.advance(r);result.events.unshift(...events);return result;}
 finish(r,cleared){const cancelled=r.battle.phase==='cancelled';const rewards=cancelled?{credits:0,ascensionCores:0}:this.reward(r,cleared);for(const k of ['credits','ascensionCores'])if(!Number.isSafeInteger(rewards[k])||rewards[k]<0)throw Error('Invalid Tower reward');if(cleared){const rec=this.state.records[r.player]??={highestFloor:0,clears:0};rec.highestFloor=10;rec.clears=(rec.clears||0)+1;}const result={id:r.id,kind:'towerResult',player:r.player,group:r.group,cleared,floorsCleared:r.cleared,enemiesDefeated:r.enemiesDefeated,cancelled,rewards,badge:this.record(r.player).badge,cards:r.battle.sides[0].cards.map(c=>({uid:c.uid,hp:c.hp}))};this.state.attempts[r.player].cleared=cleared;this.state.outbox[r.id]=result;delete this.state.runs[r.id];return structuredClone(result);}
 sweep(){const outcomes=[];for(const r of Object.values(this.state.runs))if(this.now()-r.battle.lastActivity>=TIMEOUT){r.battle.phase='cancelled';r.battle.events=[{type:'timeout'}];outcomes.push(this.finish(r,false));}return outcomes;}
 pending(){return structuredClone(Object.values(this.state.outbox));}
 acknowledge(id){delete this.state.outbox[id];}
 snapshot(){return structuredClone(this.state);}
}
module.exports={CardTower,FLOORS,TIMEOUT,TOWER_VERSION,day,towerBadge};
