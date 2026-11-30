const R=require('./registry.cjs'), M=require('./moves.cjs'), P=require('./progression.cjs');
const effects={ 'jogo-base':'burn','shoto-todoroki-base':'chilled','ryomen-sukuna-base':'burn','choso-base':'poison','toge-inumaki-base':'silence','katsuki-bakugo-base':'stun','mahito-base':'poison','satoru-gojo-base':'stun','rias-gremory-base':'burn'};
function createBattle(teams,{mode='pvp',now=Date.now()}={}){
  if(!['pvp','wild','tower'].includes(mode)||teams.length!==2||teams[0].id===teams[1].id)throw Error('Invalid battle');
  const sides=teams.map(t=>{
    if(!t.cards.length||t.cards.length>6||new Set(t.cards.map(c=>c.uid)).size!==t.cards.length)throw Error('Invalid deck');
    return {id:t.id,ai:!!t.ai,active:0,cards:t.cards.map(c=>{
      if(!c.uid||c.expedition)throw Error('Unavailable card');
      const id=R.resolveBattleId(c.id),stats=R.statsAt(id,c.level),loadout=c.loadout||M.initial(id,c.level);
      M.validateLoadout(id,c.level,loadout);
      const hp=c.hp??stats.HP;
      if(!Number.isFinite(hp)||hp<0||hp>stats.HP)throw Error('Invalid HP');
      return {...c,id,loadout,stats,hp,status:{},cooldowns:{},participated:false};
    })};
  });
  for(const s of sides){s.active=s.cards.findIndex(c=>c.hp>0);if(s.active<0)throw Error('No usable cards');}
  const speed=s=>s.cards[s.active].stats.SPD;
  const turn=speed(sides[1])>speed(sides[0])?1:0;
  sides.forEach(s=>s.cards[s.active].participated=true);
  return {mode,sides,turn,phase:'action',lastActivity:now,winner:null,events:[]};
}
const active=s=>s.cards[s.active];
function options(b){const s=b.sides[b.turn],c=active(s);return {moves:M.validateLoadout(c.id,c.level,c.loadout).map((m,i)=>({...m,index:i+1,remaining:c.cooldowns[m.id]||0})),switches:s.cards.flatMap((x,i)=>i!==s.active&&x.hp>0?[{index:i+1,id:x.id,hp:x.hp}]:[])};}
function action(state,actor,cmd,{random=Math.random,now=Date.now()}={}){
  const b=structuredClone(state);
  if(['ended','cancelled'].includes(b.phase))throw Error('Battle closed');
  if(now-b.lastActivity>=(b.mode==='tower'?600000:120000)){b.phase='cancelled';b.events=[{type:'timeout'}];return b;}
  const s=b.sides[b.turn],o=b.sides[1-b.turn];
  if(s.id!==actor)throw Error('Not your turn');
  let c=active(s),d=active(o);
  const log=(type,extra={})=>b.events.push({type,...extra});
  b.events=[];
  const hit=(target,n)=>{const amount=Math.min(target.hp,Math.max(0,n));target.hp-=amount;return amount;};
  const tick=card=>{
    for(const [k,v] of Object.entries(card.status)){
      const def=M.statuses[k];
      if(def?.hpFraction)log('statusDamage',{card:card.uid,status:k,amount:hit(card,Math.max(1,Math.round(card.stats.HP*def.hpFraction))),hp:card.hp,maxHp:card.stats.HP});
      if(v<=1)delete card.status[k];else card.status[k]=v-1;
    }
    card.cooldowns=M.tickCooldowns(card.cooldowns);
  };
  function resolve(next){
    const alive=b.sides.map(x=>x.cards.some(c=>c.hp>0));
    if(!alive[0]||!alive[1]){b.phase='ended';b.winner=alive[0]?b.sides[0].id:alive[1]?b.sides[1].id:null;log('result',{winner:b.winner});return;}
    b.turn=next;b.phase=active(b.sides[next]).hp===0?'replacement':'action';
    if(active(b.sides[1-next]).hp===0&&b.phase==='action'){b.turn=1-next;b.phase='replacement';b.resume=next;}
    else if(b.phase==='replacement')b.resume=next;
  }
  const opts=options(b);
  if(cmd.type==='switch'){
    const choice=opts.switches.find(x=>x.index===cmd.index);if(!choice)throw Error('Invalid switch');
    const forced=b.phase==='replacement';
    s.active=choice.index-1;active(s).participated=true;
    log('switch',{card:active(s).uid,forced,hp:active(s).hp,maxHp:active(s).stats.HP});
    if(forced){const next=b.resume??b.turn;delete b.resume;resolve(next);}else{tick(c);resolve(1-b.turn);}
  }else if(cmd.type==='item'){
    if(b.mode==='pvp'||b.phase!=='action')throw Error('Consumable unavailable');
    let amount=0;
    if(cmd.key==='healthPotion'){amount=Math.min(c.stats.HP-c.hp,Math.round(c.stats.HP*.30));if(!amount)throw Error('HP already full');c.hp+=amount;}
    else if(cmd.key==='purificationVial'||cmd.key==='antidote'){const keys=Object.keys(c.status).filter(k=>cmd.key==='purificationVial'||['burn','badlyBurned','poison','badlyPoisoned'].includes(k));if(!keys.length)throw Error('No eligible status effect');delete c.status[keys[0]];}
    else if(cmd.key==='energyElixir'){const m=opts.moves.find(x=>x.index===cmd.index&&x.remaining>0);if(!m)throw Error('Select a move on cooldown');c.cooldowns[m.id]=Math.max(0,c.cooldowns[m.id]-1);}
    else throw Error('Unknown consumable');
    log('item',{card:c.uid,key:cmd.key,amount,hp:c.hp,maxHp:c.stats.HP});
    tick(c);resolve(1-b.turn);
  }else{
    if(b.phase!=='action')throw Error('Choose replacement');
    const all=opts.moves.every(m=>m.remaining>0);
    const m=opts.moves.find(x=>x.index===cmd.index);
    const pass=cmd.type==='pass'&&c.status.silence&&!opts.moves.some(x=>!x.remaining&&x.category==='healing')&&!opts.switches.length;
    if(cmd.type!=='move'&&cmd.type!=='desperate'&&!pass)throw Error('Unknown action');
    if(!pass&&!all&&(!m||m.remaining>0||cmd.type==='desperate'))throw Error('Unavailable move');
    if(!pass&&!all&&c.status.silence&&m.category!=='healing')throw Error('Silenced: choose healing or switch');
    if(pass){log('silence',{card:c.uid});}
    else if(c.status.stun&&random()<.6){log('stun',{card:c.uid});}
    else if(all){
      if(c.status.silence)log('silence',{card:c.uid});
      else{
        const damage=hit(d,Math.max(1,Math.round(d.stats.HP*.08)));
        const recoil=hit(c,Math.max(2,Math.round(c.stats.HP*.12)));
        log('desperate',{card:c.uid,target:d.uid,damage,recoil,targetHp:d.hp,targetMaxHp:d.stats.HP,hp:c.hp,maxHp:c.stats.HP});
        const recharge=opts.moves[Math.min(opts.moves.length-1,Math.floor(random()*opts.moves.length))];
        c.cooldowns[recharge.id]=0;log('recharge',{move:recharge.id});
      }
    }else{
      if(m.category==='healing'){
        const n=Math.min(c.stats.HP-c.hp,Math.round(c.stats.HP*m.heal));
        c.hp+=n;
        log('heal',{card:c.uid,move:m.name,moveId:m.id,amount:n,hp:c.hp,maxHp:c.stats.HP});
      }else{
        const result=P.damage({attacker:c,defender:d,power:m.power,kind:m.kind,random});
        const dealt=hit(d,result.amount);
        log('attack',{card:c.uid,target:d.uid,move:m.name,moveId:m.id,...result,amount:dealt,hp:d.hp,maxHp:d.stats.HP});
        const effect=effects[c.id];
        if(d.hp>0&&effect&&m.power>=1.5&&(effect==='silence'||random()<(m.category==='ultimate'?.45:.2))){
          d.status=M.applyStatus(d.status,effect);
          log('status',{card:d.uid,status:effect});
        }
      }
      c.cooldowns[m.id]=m.cooldown+1;
    }
    tick(c);resolve(1-b.turn);
  }
  b.lastActivity=now;
  return b;
}
function aiAction(b,{random=Math.random}={}){const s=b.sides[b.turn];if(!s.ai)throw Error('Not AI turn');const o=options(b),c=active(s);if(b.phase==='replacement')return {type:'switch',index:o.switches[0].index};const ready=o.moves.filter(m=>!m.remaining),heal=ready.find(m=>m.category==='healing');if(!ready.length)return {type:'desperate'};if(heal&&(c.hp/c.stats.HP<.45||c.status.silence))return {type:'move',index:heal.index};const attacks=ready.filter(m=>m.category!=='healing'&&!c.status.silence).sort((a,b)=>b.power-a.power);if(attacks.length)return {type:'move',index:attacks[0].index};if(o.switches.length)return {type:'switch',index:o.switches[0].index};if(heal)return {type:'move',index:heal.index};return {type:'pass'};}
function rewards(b){
  if(b.phase!=='ended')throw Error('Battle not finished');
  const forfeited=b.events?.some(e=>e.type==='forfeit');
  return b.sides.map((s,i)=>{
    const enemies=b.sides[1-i].cards,won=b.winner===s.id,draw=b.winner===null;
    const defeated=enemies.filter(c=>c.hp===0);
    let xp=0;
    if(!forfeited){
      if(b.mode==='wild')xp=won?Math.min(60,25+Math.floor(enemies[0].level/2)):5;
      else if(b.mode==='pvp')xp=won?40:draw?20:10;
      else if(b.mode==='tower')xp=won?(defeated.some(c=>c.towerBoss)?150:Math.min(100,30+10*(b.towerFloor||1))):Math.min(20,5*defeated.length);
    }
    return {player:s.id,xp:s.cards.filter(c=>c.participated&&c.level<100&&xp>0).map(c=>({id:c.uid,xp}))};
  });
}
module.exports={createBattle,options,action,aiAction,rewards};
