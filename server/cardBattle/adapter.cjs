const {Economy,ODDS,RARITIES}=require('./economy.cjs'),{WildEncounters,randomCharacterId}=require('./wild.cjs'),{PvP}=require('./pvp.cjs'),{CardTower,FLOORS}=require('./tower.cjs'),{Expeditions,DIFFICULTIES}=require('./expeditions.cjs'),B=require('./battle.cjs'),R=require('./registry.cjs'),M=require('./moves.cjs');
const {randomUUID}=require('node:crypto');
const meta=c=>c.id.startsWith('catalog:')?R.getCollectible(c.id):R.getCard(c.id);
const itemKeys=['healthPotion','purificationVial','xpBooster','energyElixir','antidote'];
const itemNames={healthPotion:'Health Potion',purificationVial:'Purification Vial',xpBooster:'XP Booster',energyElixir:'Energy Elixir',antidote:'Antidote'};
const packKeys=['miniUniversal','midiUniversal','maxiUniversal','super','universal'];
const packNames={miniUniversal:'Mini Universal Pack',midiUniversal:'Midi Universal Pack',maxiUniversal:'Maxi Universal Pack',super:'Super Pack',universal:'Universal Card Pack'};
const cardLine=(c,i)=>{const m=meta(c);return `${String(i+1).padStart(2,'0')}. ${m.name} · ${m.rarity} · Lv. ${c.level}`;};
function displayCard(text,id){
  return {text, artwork:R.cardArtwork(id)};
}
const num=s=>/^\d+$/.test(s||'')?Number(s):NaN;
const tierAliases={
  c:'C',common:'C',basic:'C',
  uc:'UC',uncommon:'UC',
  r:'R',rare:'R',
  sr:'SR','super rare':'SR',superrare:'SR',
  ssr:'SSR','ss rare':'SSR',ssrare:'SSR',
  ur:'UR','ultra rare':'UR',ultrarare:'UR',
};
const catalogRow=(c,index)=>`${String(index).padStart(3,'0')}. ${c.name} · ${c.series} · ${c.rarity}`;
const searchWords=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean);
const matchesWords=(value,query)=>{const haystack=searchWords(value);return searchWords(query).every(word=>haystack.some(token=>token===word||token.startsWith(word)));};
function services(s){for(const k of ['economy','wild','pvp','tower','exped','decks','shop','heals','nextSpawn','notices'])s[k]??={};s.settings??={};if(typeof s.settings.effectsEnabled!=='boolean')s.settings.effectsEnabled=false;if(!Number.isFinite(s.settings.spawnCooldownMs))s.settings.spawnCooldownMs=1800000;if(!Number.isFinite(s.settings.spawnChance))s.settings.spawnChance=.35;const economy=new Economy({state:s.economy});let wild,pvp,tower,exped;const busy=p=>!!(pvp.active(p)||tower.active(p)||Object.values(wild.state.groups).some(e=>e.battle?.sides[0].id===p));const selected=p=>{
  const all=economy.collection(p);
  const byId=new Map(all.map(card=>[card.uid,card]));
  const saved=[...new Set(s.decks[p]??[])].map(id=>byId.get(id)).filter(c=>c&&R.isBattleReady(c.id));
  return saved.length?saved.slice(0,6):all.filter(c=>R.isBattleReady(c.id)).slice(0,6);
};const deck=p=>selected(p).filter(c=>!exped.locked(p,c.uid));wild=new WildEncounters({state:s.wild,canBattle:p=>!busy(p)});pvp=new PvP({state:s.pvp,canBattle:p=>!busy(p),getDeck:deck});tower=new CardTower({state:s.tower,canBattle:p=>!busy(p),getDeck:deck});exped=new Expeditions({state:s.exped,getCollection:p=>economy.collection(p),canAssign:p=>!busy(p)});return {economy,wild,pvp,tower,exped,busy,deck,selected,state:s};}
const ownerCount=(economy,id)=>Object.values(economy.state.players).filter(player=>player.cards?.some(card=>card.id===id)).length;
const spawnable=(economy,wild)=>R.list().filter(card=>ownerCount(economy,card.id)+Object.values(wild.state.groups).filter(encounter=>encounter.card?.id===card.id).length<3);
const spawnAvailable=(economy,wild,group)=>{const roster=spawnable(economy,wild);if(!roster.length)throw Error('Every Card Battle variant already has three owners');return wild.spawn(group,{id:randomCharacterId(Math.random,roster,wild.state.previous[group])});};
function settle(v,{claimExpeditionFor}={}){
  const {economy:e,wild,pvp,tower,exped}=v;
  for(const service of [wild,pvp,tower,exped]){
    service.sweep();
    for(const r of service.pending()){
      const grant=(p,credits,items={},cards=[],xp=[],hp=[])=>{
        const result=e.grant(p,r.id,{credits,items,cards,xp:xp.map(x=>({...x,xp:x.xp*e.xpMultiplier(p)}))});
        if(!result.duplicate&&hp.length)e.transaction(p,pl=>{for(const x of hp){const c=pl.cards.find(c=>c.uid===x.uid);if(c)c.hp=Math.min(x.hp,R.statsAt(c.id,c.level).HP);}});
      };
      if(service===wild){
        const captured=r.captured&&!e.collection(r.player).some(card=>card.id===r.captured.id)&&ownerCount(e,r.captured.id)<3?[r.captured]:[];
        grant(r.player,r.credits,{},captured,r.xp,r.cards);
        if(r.replace&&!wild.get(r.group))v.state.nextSpawn[r.group]=0;
      }else if(service===pvp){for(const p of r.players)grant(p.player,p.credits,{},[],p.xp,[]);}
      else if(r.kind==='floorXP')grant(r.player,0,{},[],r.xp);
      else if(r.kind==='towerResult')grant(r.player,r.rewards.credits,{ascensionCores:r.rewards.ascensionCores},[],[],r.cards);
      else if(r.kind==='expeditionCompleted'){
        if(r.player!==claimExpeditionFor)continue;
        grant(r.player,r.rewards.credits,{trainingMaterials:r.rewards.trainingMaterials,ascensionCores:r.rewards.ascensionCores});
      }
      service.acknowledge(r.id);
    }
  }
}
const UI=require('./presentation.cjs');
function battleReply(b,ctx,extra=''){return {text:UI.battleText(b,ctx,extra),battle:b};}
function outcomeText(outcome){
  if(!outcome)return '';
  const reward=outcome.rewards||outcome,lines=[];
  if(Number.isFinite(reward.credits)&&reward.credits>0)lines.push(`Credits earned: +${reward.credits}`);
  if(Number.isFinite(reward.ascensionCores)&&reward.ascensionCores>0)lines.push(`Ascension Cores: +${reward.ascensionCores}`);
  if(outcome.captured){const card=meta(outcome.captured);lines.push(`Card claimed: ${card.name} · ${card.rarity}`);}
  return lines.length?`*BATTLE REWARDS*\n${lines.join('\n')}`:'';
}
const TOWER_TRANSITIONS={
  1:'The tower is dark and covered in thick mist. A faint rustling comes from somewhere in the shadows...\n\nSuddenly, something emerges!',
  2:'You leave the entrance behind and venture deeper into the tower.\n\nThe narrow stone corridor stretches ahead. Strange markings cover its walls, and something moves beyond the faint light...',
  3:'The staircase leads you into a vast chamber overtaken by creeping vines and twisted roots.\n\nDust falls from the ceiling as the ground trembles beneath your feet...\n\nSomething is stirring in the darkness.',
  4:'You emerge from the overgrown chamber into an abandoned hall.\n\nBroken pillars line the walls, and faded banners hang from the ceiling. The silence is unsettling...\n\nA cold breeze sweeps through the hall.',
  5:'You enter a massive chamber. The doors slam shut behind you.\n\nA powerful presence fills the room...\n\n*The Guardian awaits!*',
  6:"You leave the Guardian's chamber and climb a narrow staircase.\n\nThe walls grow darker, and an eerie glow flickers ahead...",
  7:'You enter a dimly lit chamber filled with broken statues. Their hollow eyes seem to follow your every movement...\n\nSomething lurks in the shadows...',
  8:'You step into a narrow passage lined with cracked stone walls.\n\nA distant growl echoes through the darkness. Something is approaching...',
  9:'You climb into a vast, crumbling chamber. The walls are covered in strange markings, and the air feels unusually heavy...\n\nA menacing presence draws near...',
  10:'You reach the highest floor of the tower.\n\nA massive chamber stretches before you. The enormous doors close behind you as a terrifying presence fills the room...\n\n*The Final Guardian awaits!*',
};
const towerTransition=floor=>{
  const meta=FLOORS[floor-1];
  return `🏰 *CARD TOWER*\n\n━━━━━━━━━━━━━━━━━━\n\n*FLOOR ${floor} / 10 (${meta.rank}-Rank)*\n\n${TOWER_TRANSITIONS[floor]}\n\n━━━━━━━━━━━━━━━━━━`;
};
const expeditionList=prefix=>`*🧭 CARD EXPEDITIONS*\n\nSend your cards on expeditions to explore unknown regions and collect valuable resources.\n\n*AVAILABLE EXPEDITIONS*\n\n${DIFFICULTIES.map(d=>`${d.id}. ${d.name}\n   Min. Level: ${d.minLevel}+\n   Duration: ${d.hours} Hour${d.hours===1?'':'s'}`).join('\n\n')}\n\n━━━━━━━━━━━━━━\n\nType \`${prefix}exped start <number>\` to select an expedition difficulty.`;
const expeditionRewards=r=>`*🧭 EXPEDITION COMPLETED!*\n\n_Your selected cards have returned from their expedition!_\n\n*REWARDS OBTAINED*\n\n- Credits × ${r.rewards.credits}\n- Training Materials × ${r.rewards.trainingMaterials}\n- Ascension Cores × ${r.rewards.ascensionCores}\n\nYour cards have been returned to your collection.`;
function run(state,ctx,command,args){
  const v=services(state),{economy:e,wild,pvp,tower,exped,busy,deck,selected}=v;
  settle(v);
  const p=ctx.player,g=ctx.group,pre=ctx.prefix+'cb ',a=args[0],n=num(a),info=()=>e.info(p),list=()=>e.collection(p),reply=text=>({text});
  const requireIdle=()=>{if(busy(p))throw Error('Finish your battle first');};
  const owned=i=>{const c=list()[i-1];if(!c)throw Error('Invalid collection index');return c;};
  const current=()=>{const m=pvp.active(p);if(m?.group===g)return {kind:'pvp',battle:m.battle};const w=wild.get(g);if(w?.battle?.sides[0].id===p)return {kind:'wild',battle:w.battle};const t=tower.active(p);if(t?.group===g)return {kind:'tower',battle:t.battle};throw Error('No active battle in this group');};
  let result;
  const requireDeck=(id)=>{
    if(!e.collection(id).length)throw Error(id===p?`Claim your starter cards first with ${ctx.prefix}starter.`:`${ctx.label(id)} needs to claim starter cards with ${ctx.prefix}starter.`);
    const available=deck(id);
    if(!available.some(c=>(c.hp??1)>0))throw Error(`${ctx.label(id)} needs an available card. Check ${ctx.prefix}deck, choose cards outside expeditions, or use ${ctx.prefix}heal.`);
    return available;
  };
  switch(command){
  case 'help':return reply([
    '*CARD BATTLE*',`${list().length} cards · ${info().credits} Credits`,'',
    '*Collection*',`${ctx.prefix}starter — Starter cards`,`${ctx.prefix}cards [page|search] · ${ctx.prefix}catalog [page|search]`,`${ctx.prefix}ss <series> · ${ctx.prefix}ci <name> [tier]`,`${ctx.prefix}deck [number] · ${ctx.prefix}card <number>`,`${ctx.prefix}swap <a> <b> · ${ctx.prefix}t2col <deck> <col>`,'',
    '*Battle*',`${ctx.prefix}wild — Spawn a Wild Card`,`${ctx.prefix}claim · ${ctx.prefix}pvp @user · ${ctx.prefix}tower start`,'',
    '*Resources*',`${ctx.prefix}cardshop · ${ctx.prefix}bag · ${ctx.prefix}exped`,`${pre}more — Controls and settings`
  ].join('\n'));
  case 'more':return reply([
    '*CARD BATTLE CONTROLS*',`${ctx.prefix}move <n> · ${ctx.prefix}switch · ${ctx.prefix}forfeit · ${ctx.prefix}heal`,
    `${pre}buy <n> · ${ctx.prefix}cardpack info · ${ctx.prefix}openpack · ${ctx.prefix}openspack · ${pre}use <item>`,
    `${ctx.prefix}learn · ${ctx.prefix}cmi · ${ctx.prefix}merge <a> <b> <c>`,`${ctx.prefix}effects on|off`
  ].join('\n'));
  case 'start':{
    const prior=info();
    if(prior.receipts['starter-v1']||prior.receipts['starter-v2'])return reply(`Your account is ready. Use ${ctx.prefix}cards`);
    const eligible=R.list().filter(c=>['Common','Uncommon'].includes(c.rarity)&&ownerCount(e,c.id)<3);
    const picks=[];
    while(picks.length<4&&eligible.length){
      picks.push(eligible.splice(e.roll(eligible.length),1)[0]);
    }
    if(picks.length!==4)throw Error('Starter roster is incomplete');
    const cards=picks.map(c=>({id:c.id,level:5}));
    e.grant(p,'starter-v2',{credits:250,cards});
    return reply('Starter cards · 250 Credits\n'+cards.map(cardLine).join('\n'));
  }
  case 'collection':{
    const pageToken=args.at(-1),page=/^\d+$/.test(pageToken||'')?Number(pageToken):1;
    const query=(/^\d+$/.test(pageToken||'')?args.slice(0,-1):args).join(' ').toLowerCase();
    const matches=list().map((card,index)=>({card,index})).filter(({card})=>{const m=meta(card);return !query||matchesWords(`${m.name} ${m.series} ${m.rarity}`,query);});
    const pages=Math.max(1,Math.ceil(matches.length/20));if(page<1||page>pages)throw Error(`Choose a page from 1 to ${pages}`);
    const rows=matches.slice((page-1)*20,page*20).map(({card,index})=>cardLine(card,index));
    const countLabel=`${matches.length} ${matches.length===1?'Card':'Cards'}`;
    return reply(UI.title('YOUR COLLECTION')+`\n${countLabel} · Page ${page}/${pages}\n\n`+(rows.join('\n')||'No matching cards.')+`\n\n${ctx.prefix}card <number> — View card\n${ctx.prefix}cards <search> [page] — Filter collection`);
  }
  case 'catalog':{
    const pageToken=args.at(-1),page=/^\d+$/.test(pageToken||'')?Number(pageToken):1;
    const query=(/^\d+$/.test(pageToken||'')?args.slice(0,-1):args).join(' ').toLowerCase();
    const all=R.collectibleList().filter(c=>!query||matchesWords(`${c.name} ${c.series} ${c.rarity} ${c.catalogRarity}`,query));
    const pages=Math.max(1,Math.ceil(all.length/20));if(page<1||page>pages)throw Error(`Choose a page from 1 to ${pages}`);
    const rows=all.slice((page-1)*20,page*20).map((c,i)=>catalogRow(c,(page-1)*20+i+1));
    return reply(UI.title('CARD CATALOG')+`\n${all.length}/491 cards · Page ${page}/${pages}\n\n${rows.join('\n')}\n\n${ctx.prefix}catalog <search> [page]`);
  }
  case 'ss':{
    const pageToken=args.at(-1),page=/^\d+$/.test(pageToken||'')?Number(pageToken):1;
    const query=(/^\d+$/.test(pageToken||'')?args.slice(0,-1):args).join(' ').trim().toLowerCase();
    const catalog=R.collectibleList();
    if(!query){
      const series=[...new Set(catalog.map(c=>c.series))].sort((a,b)=>a.localeCompare(b));
      return reply(UI.title('CARD SERIES')+'\n\n'+series.map(name=>`${name} · ${catalog.filter(c=>c.series===name).length} cards`).join('\n')+`\n\nUse ${ctx.prefix}ss <series>`);
    }
    const matches=catalog.filter(c=>matchesWords(c.series,query));
    const pages=Math.max(1,Math.ceil(matches.length/20));if(page<1||page>pages)throw Error(`Choose a page from 1 to ${pages}`);
    const rows=matches.slice((page-1)*20,page*20).map((c,i)=>catalogRow(c,(page-1)*20+i+1));
    return reply(UI.title('SERIES SEARCH')+`\n${matches.length} cards · Page ${page}/${pages}\n\n${rows.join('\n')||'No cards matched that series.'}\n\n${ctx.prefix}ss <series> [page]`);
  }
  case 'ci':{
    const tokens=[...args];
    const page=/^\d+$/.test(tokens.at(-1)||'')?Number(tokens.pop()):1;
    const tier=tierAliases[(tokens.at(-1)||'').toLowerCase()];if(tier)tokens.pop();
    const query=tokens.join(' ').trim().toLowerCase();
    if(!query&&!tier)throw Error(`Use ${ctx.prefix}ci <name> [C|UC|R|SR|SSR|UR]`);
    const matches=R.collectibleList().filter(c=>(!query||matchesWords(c.name,query))&&(!tier||c.catalogRarity===tier));
    const pages=Math.max(1,Math.ceil(matches.length/20));if(page<1||page>pages)throw Error(`Choose a page from 1 to ${pages}`);
    const mentionedOwners=new Set(),ownership=c=>{
      const variantIds=new Set([c.id,c.battleId].filter(Boolean));
      const ownerIds=Object.entries(e.state.players).filter(([,player])=>player.cards?.some(card=>variantIds.has(card.id))).map(([id])=>id);
      const ownerLines=ownerIds.map(id=>{const jid=ctx.mention?.(id);if(jid)mentionedOwners.add(jid);return `   ${jid?`@${jid.split('@')[0]}`:`@${ctx.label(id)}`}`;});
      return [`   Owners (${ownerIds.length}/3)`,...(ownerLines.length?ownerLines:['   None yet'])];
    };
    const rows=matches.slice((page-1)*20,page*20).flatMap((c,i)=>[catalogRow(c,(page-1)*20+i+1),...ownership(c)]);
    const text=UI.title('CARD NAME SEARCH')+`\n${matches.length} cards${tier?` · Tier ${tier}`:''} · Page ${page}/${pages}\n\n${rows.join('\n')||'No cards matched that name and tier.'}\n\n${ctx.prefix}ci <name> [tier] [page]`;
    return matches.length?{...displayCard(text,matches[(page-1)*20].id),mentions:[...mentionedOwners]}:reply(text);
  }
  case 'deck':{
    const currentDeck=selected(p);
    if(!args.length){
      return reply(UI.title('BATTLE DECK')+'\n\n'+(currentDeck.map((c,i)=>cardLine(c,i)+(exped.locked(p,c.uid)?' · On expedition':'')).join('\n')||`No battle-ready cards. Use ${ctx.prefix}starter`)+`\n\n${ctx.prefix}deck <number> — View deck card\n${ctx.prefix}swap <a> <b> — Swap deck slots\n${ctx.prefix}t2col <deck> <col> — Swap with collection`);
    }
    if(args.length===1||(args.length===2&&args[1]==='moves')){
      if(!Number.isInteger(n)||n<1||n>currentDeck.length)throw Error('Invalid deck index');
      const c=currentDeck[n-1];
      if(args[1]==='moves')return reply(UI.moveList(c,pre,n));
      return displayCard(UI.cardInfo(c,pre,n,'deck'),c.id);
    }
    requireIdle();
    if(args.length>6||new Set(args.map(num)).size!==args.length)throw Error('Select 1–6 distinct indices');
    const cards=args.map(x=>owned(num(x)));
    if(cards.some(c=>!R.isBattleReady(c.id)))throw Error('Decks can only use battle-ready cards');
    if(cards.some(c=>exped.locked(p,c.uid)))throw Error('Card is on expedition');
    state.decks[p]=cards.map(c=>c.uid);
    return reply('Deck updated.');
  }
  case 'swap':{
    requireIdle();
    const currentDeck=selected(p);
    if(!currentDeck.length)throw Error(`No battle-ready cards. Use ${ctx.prefix}starter`);
    const i=num(args[0]),j=num(args[1]);
    if(!Number.isInteger(i)||!Number.isInteger(j)||i<1||j<1||i>currentDeck.length||j>currentDeck.length||i===j){
      throw Error(`Use ${ctx.prefix}swap <deck slot 1> <deck slot 2> (1–${currentDeck.length})`);
    }
    const next=currentDeck.map(c=>c.uid);
    [next[i-1],next[j-1]]=[next[j-1],next[i-1]];
    state.decks[p]=next;
    return reply(`Swapped Deck slot ${i} (${meta(currentDeck[i-1]).name}) with Deck slot ${j} (${meta(currentDeck[j-1]).name}).`);
  }
  case 't2col':{
    requireIdle();
    const currentDeck=selected(p);
    if(!currentDeck.length)throw Error(`No battle-ready cards. Use ${ctx.prefix}starter`);
    const deckIdx=num(args[0]),colIdx=num(args[1]);
    if(!Number.isInteger(deckIdx)||deckIdx<1||deckIdx>currentDeck.length){
      throw Error(`Invalid deck index. Use ${ctx.prefix}t2col <deck slot> <collection index>`);
    }
    const deckCard=currentDeck[deckIdx-1];
    const colCard=owned(colIdx);
    if(!R.isBattleReady(colCard.id))throw Error('Decks can only use battle-ready cards');
    if(exped.locked(p,deckCard.uid)||exped.locked(p,colCard.uid))throw Error('Card is on expedition');
    if(deckCard.uid===colCard.uid)throw Error('That card is already in that Deck slot');
    const next=currentDeck.map(c=>c.uid);
    const existingSlot=next.indexOf(colCard.uid);
    if(existingSlot>=0){
      [next[deckIdx-1],next[existingSlot]]=[next[existingSlot],next[deckIdx-1]];
    }else{
      next[deckIdx-1]=colCard.uid;
    }
    state.decks[p]=next;
    return reply(`Swapped Deck slot ${deckIdx} (${meta(deckCard).name}) with Collection #${colIdx} (${meta(colCard).name}).`);
  }
  case 'card':{
    const c=owned(n);
    if(args[1]==='moves'){
      if(!R.isBattleReady(c.id))throw Error('Moves will be available after this card receives battle data and a sprite');
      return reply(UI.moveList(c,pre,n));
    }
    return displayCard(UI.cardInfo(c,pre,n,'card'),c.id);
  }
  case 'effects':{if(!a)return reply(`Battle effects are currently ${state.settings.effectsEnabled?'ON':'OFF'}. Use ${pre}effects on or ${pre}effects off.`);if(!['on','off'].includes(a))throw Error(`Use ${pre}effects on or ${pre}effects off.`);state.settings.effectsEnabled=a==='on';return reply(`Battle effects ${state.settings.effectsEnabled?'enabled':'disabled'}.`);}
  case 'cmi':{const c=owned(n),id=R.resolveBattleId(c.id),m=M.available(id,c.level)[num(args[1])-1];if(!m)throw Error('Use cmi <card index> <move index>');return reply(`${m.name} [${m.category}]\nUnlock Lv.${m.level} · Cooldown ${m.cooldown} turns\n${m.category==='healing'?`Healing: ${Math.round(m.heal*100)}% max HP`:`Power: ${m.power}× · ${m.kind}`}`);}
  case 'learn':{requireIdle();const c=owned(n),id=R.resolveBattleId(c.id);if(exped.locked(p,c.uid))throw Error('Card on expedition');const pool=M.available(id,c.level),learn=pool[num(args[1])-1],forget=num(args[2]);if(!learn||!Number.isInteger(forget)||forget<0||(forget>0&&!pool[forget-1]))throw Error('Invalid move indices');const loadout=M.equip(id,c.level,c.loadout||M.initial(id,c.level),learn.id,forget===0?null:pool[forget-1].id);e.transaction(p,pl=>{pl.cards.find(x=>x.uid===c.uid).loadout=loadout;});return reply('Move equipped.');}
  case 'wild':{
    const previous=wild.get(g);
    const active=Boolean(previous?.battle);
    if(!active){
      if(previous){wild.state.previous[g]=previous.card.id;delete wild.state.groups[g];}
      spawnAvailable(e,wild,g);state.nextSpawn[g]=Date.now()+state.settings.spawnCooldownMs;
    }
    const w=wild.get(g),c=R.getCard(w.card.id);
    const heading=active?'*WILD CARD BATTLE IN PROGRESS*':'*WILD CARD SPOTTED*';
    return displayCard(`${heading}\n\n${c.name}\nLv. ${w.card.level} · ${c.rarity} · ${c.type}\n\n${ctx.prefix}claim — Challenge`,c.id);
  }
  case 'claim':{
    result=wild.claim(g,p,requireDeck(p));
    settle(v);
    const intro=[
      '*CARD BATTLE*',
      '',
      `${ctx.label(p)} has challenged ${result.enemyName}!`,
      '',
      `${result.enemyName}:`,
      `"${result.dialogue}"`,
      '',
      '*BATTLE STARTING...*'
    ].join('\n');
    const outcomeLine=outcomeText(result.outcome);
    return {
      text: intro,
      followUp: battleReply(result.battle,ctx,outcomeLine),
    };
  }
  case 'pvp':
    if(a?.toLowerCase()==='accept'){result=pvp.accept(g,p);break;}
    if(a?.toLowerCase()==='decline'){pvp.decline(g,p);return reply('PvP challenge declined.');}
    if(!a&&!ctx.target)return reply(`${ctx.prefix}pvp @user · accept · decline`);
    if(!ctx.target)throw Error('Mention one player or reply to their message');
    if(ctx.target===p)throw Error('Cannot challenge yourself');
    requireDeck(p);
    requireDeck(ctx.target);
    pvp.challenge(g,p,ctx.target);
    return {...reply(`*⚔️ PVP CHALLENGE!*\n\n${ctx.label(p)} has challenged ${ctx.label(ctx.target)} to a card battle!\n\n> ${ctx.prefix}pvp accept\n> ${ctx.prefix}pvp decline\n\n_Challenge expires in 60 seconds._`),asset:'thumbnails/pvp-challenge.jpg'};
  case 'tower':{
    if(a==='start'){
      requireDeck(p);result=tower.start(g,p);
      return {...battleReply(result.battle,ctx,towerTransition(result.floor)),towerFloor:result.floor};
    }
    const ti=tower.info(p);
    if(ti.active)return reply(`🏰 *TOWER RUN ACTIVE*\n\nYou're currently on Floor ${ti.activeFloor} (${FLOORS[ti.activeFloor-1].rank}-Rank).\n\nType \`${ctx.prefix}tower start\` to resume the battle.`);
    if(!ti.available&&!ti.active)return reply(`⏳ *DAILY ATTEMPT USED!*\n\nYou've already challenged the Tower today. Come back tomorrow for another run!`);
    return reply(`*🏰 CARD TOWER*\n\nChallenge all 10 floors (E-Rank to S-Rank) and face increasingly powerful opponents.\n\n*TOWER RECORD*\nHighest Floor: ${ti.record.highestFloor}/10\nTower Rank: ${ti.record.badge}\n\n_One attempt per day._\n\n━━━━━━━━━━━━━━\n\n*REWARDS*\n\n- Card XP\n- Credits\n- Ascension Materials\n\n━━━━━━━━━━━━━━\n\nComplete all 10 floors to claim the full rewards!\n\nType \`${ctx.prefix}tower start\` to begin!`);
  }
  case 'next':result=tower.next(g,p);return {...battleReply(result.battle,ctx,towerTransition(result.floor)),towerFloor:result.floor};
  case 'move':case 'switch':case 'desperate':case 'pass':{const cur=current();if(command==='switch'&&!a){if(cur.battle.sides[cur.battle.turn].id!==p)throw Error('Not your turn');return reply(B.options(cur.battle).switches.map(x=>`${x.index}. ${R.getCard(x.id).name} · HP ${x.hp}`).join('\n')||'No available switches');}const cmd={type:command,index:n};result=cur.kind==='pvp'?pvp.act(g,p,cmd):cur.kind==='wild'?wild.act(g,p,cmd):tower.act(g,p,cmd);break;}
  case 'forfeit':{const cur=current();const match=cur.kind==='pvp'?pvp.active(p):cur.kind==='wild'?wild.get(g):tower.active(p);const b=match.battle;b.phase='ended';b.winner=b.sides.find(side=>side.id!==p).id;b.lastActivity=Date.now();b.events=[{type:'forfeit',player:p}];if(cur.kind==='pvp')pvp.finish(match);else if(cur.kind==='wild')wild.finish(g,match);else{const summary={floor:match.floor,enemiesDefeated:match.enemiesDefeated};tower.finish(match,false);settle(v);return {text:`🏰 *CARD TOWER*\n\n━━━━━━━━━━━━━━━━━━\n\n*RUN FORFEITED!*\n\nGiving up already?\n\nThe Tower expected a challenge, not a coward.\n\nFloor reached: ${summary.floor}\nEnemies defeated: ${summary.enemiesDefeated}\n\n━━━━━━━━━━━━━━━━━━\n\nYour Tower progress has been reset.\n\nYou can challenge the Tower again tomorrow!`,battle:b};}settle(v);return battleReply(b,ctx,`${ctx.label(p)} forfeited the battle!`);}
  case 'heal':requireIdle();if(Date.now()<(state.heals[p]||0))throw Error('Healing is on cooldown');e.transaction(p,pl=>{for(const c of pl.cards)if(R.isBattleReady(c.id)&&!exped.locked(p,c.uid))c.hp=R.statsAt(c.id,c.level).HP;});state.heals[p]=Date.now()+1800000;return reply('Battle-ready cards healed.');
  case 'exped':{
    const i=exped.info(p);
    if(!a&&i.completed){const done=exped.claim(p);settle(v,{claimExpeditionFor:p});return {...reply(expeditionRewards(done)),asset:'thumbnails/expedition-team.jpg'};}
    if(!a&&i.active)return reply(`*🧭 ACTIVE EXPEDITION*\n\n_Your selected cards are currently on an expedition_\n\n*Difficulty:* ${i.difficulty.name}\n*Time Remaining:* ${Math.max(1,Math.ceil(i.remainingMs/60000))} minutes`);
    if(!a)return {...reply(expeditionList(ctx.prefix)),asset:'thumbnails/expedition-entrance.jpg'};
    if(a==='start'){
      const d=exped.choose(p,num(args[1]));
      return reply(`*🧭 ${d.name.toUpperCase()} EXPEDITION*\n\nSelect 3 cards to send on an expedition.\n\n*EXPEDITION DETAILS*\n> Difficulty: ${d.name}\n> Min. Level: ${d.minLevel}+\n> Duration: ${d.hours} hour${d.hours===1?'':'s'}\n\nType \`${ctx.prefix}exped select <card 1> <card 2> <card 3>\` to choose your cards.`);
    }
    if(a==='select'){
      const r=exped.select(p,args.slice(1).map(num));
      return reply(`*🧭 EXPEDITION CONFIRMATION*\n\n*SELECTED CARDS*\n\n${r.cards.map((c,index)=>`${index+1}. ${meta(c).name} - Lv. ${c.level}`).join('\n')}\n\n━━━━━━━━━━━━━━\n\nType \`${ctx.prefix}exped confirm\` to begin your expedition.`);
    }
    if(a==='confirm'){
      const r=exped.confirm(g,p);
      return reply(`*🧭 EXPEDITION STARTED!*\n\nDifficulty: ${r.difficulty.name}\n\n*EXPEDITION TEAM*\n\n${r.cards.map((c,index)=>`${index+1}. ${meta(c).name} - Lv. ${c.level}`).join('\n')}\n\nDuration: ${r.difficulty.hours} hour${r.difficulty.hours===1?'':'s'}\n\nUse \`${ctx.prefix}exped\` to check expedition progress.`);
    }
    throw Error(`Use ${ctx.prefix}exped start <number>`);
  }
  case 'shop':{
    const credits=info().credits;
    if(!a)return reply([
      '🛒 *CARD SHOP*',
      '',
      `💳 Credits: ${credits}`,
      '',
      `\`${ctx.prefix}cardshop 1\` - Card Packs`,
      `\`${ctx.prefix}cardshop 2\` - Consumables`,
      '',
      'Token Exchange - Coming Soon',
    ].join('\n'));
    const items=e.shop(n);
    state.shop[p]=n;
    if(n===1){
      return reply([
        '🎴 *CARD PACKS*',
        '',
        `💳 Credits: ${credits}`,
        '',
        '━━━━━━━━━━━━━━━━━━',
        '',
        items.map(x=>`• ${x.index}. ${x.name} — ${x.price.toLocaleString()} Credits`).join('\n\n'),
        '',
        '━━━━━━━━━━━━━━━━━━',
        '',
        `Type \`${ctx.prefix}cardpack info\` to view drop chances.`,
        '',
        '━━━━━━━━━━━━━━━━━━',
        '',
        `\`${pre}buy <number>\``,
      ].join('\n'));
    }
    return reply([
      '🧪 *CONSUMABLES*',
      '',
      `💳 Credits: ${credits}`,
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      items.map(x=>`${x.index}. ${x.name} — ${x.price.toLocaleString()} Credits\n${x.description}`).join('\n\n'),
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      `\`${pre}buy <number>\``,
    ].join('\n'));
  }
  case 'cardpack':{
    if(a&&a.toLowerCase()!=='info')throw Error(`Use ${ctx.prefix}cardpack info`);
    const pct=v=>String(v/100);
    const uRates=RARITIES.map((r,i)=>`${r}: ${pct(ODDS.universal[i])}%`).join('\n');
    const sRates=RARITIES.slice(2).map((r,i)=>`${r}: ${pct(ODDS.super[i+2])}%`).join('\n');
    return reply([
      '🎴 *CARD PACK INFORMATION*',
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '*MINI UNIVERSAL PACK*',
      '• Guaranteed: 2 Cards',
      'Bonus Card: 5% chance',
      '',
      '*MIDI UNIVERSAL PACK*',
      '• Guaranteed: 4 Cards',
      'Bonus Card: 5% chance',
      '',
      '*MAXI UNIVERSAL PACK*',
      '• Guaranteed: 6 Cards',
      'Bonus Card: 5% chance',
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '*SUPER PACK*',
      '',
      'Guaranteed: 4 Cards',
      '',
      'No Common or Uncommon Cards',
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '*RARITY DROP RATES*',
      '',
      uRates,
      '',
      '━━━━━━━━━━━━━━━━━━',
      '',
      '*SUPER PACK RARITY DROP RATES*',
      '',
      sRates,
      '',
      '━━━━━━━━━━━━━━━━━━',
    ].join('\n'));
  }
  case 'buy':{const r=e.buy(p,state.shop[p]||1,n);return reply(`Purchased ${r.name}. Balance: ${r.balance} Credits.`);}
  case 'openpack':case 'openspack':{
    let kind='super';
    if(command==='openpack'){
      const token=(a||'').toLowerCase();
      const map={mini:'miniUniversal','1':'miniUniversal',miniuniversal:'miniUniversal',midi:'midiUniversal','2':'midiUniversal',midiuniversal:'midiUniversal',maxi:'maxiUniversal','3':'maxiUniversal',maxiuniversal:'maxiUniversal',super:'super','4':'super',universal:'universal'};
      if(token){
        kind=map[token];
        if(!kind)throw Error(`Use ${ctx.prefix}openpack <mini|midi|maxi|super>`);
      }else{
        const owned=info().items||{};
        const universalOwned=['miniUniversal','midiUniversal','maxiUniversal','universal'].filter(k=>(owned[k]||0)>0);
        if(universalOwned.length>1){
          return reply(`*PACKS IN BAG*\n\n${universalOwned.map(k=>`• ${packNames[k]}: ${owned[k]}`).join('\n')}\n\nUse \`${ctx.prefix}openpack <mini|midi|maxi>\` to choose one.`);
        }
        kind=universalOwned[0]||'miniUniversal';
      }
    }
    const r=e.open(p,kind);
    return displayCard([
      UI.title(`${(r.name||'PACK').toUpperCase()} OPENED`),
      ...(r.bonus?['✨ Bonus card triggered!']:[]),
      '',
      ...r.cards.map(cardLine),
      '',
      `Use ${ctx.prefix}cards to view your collection.`,
    ].join('\n'),r.cards[0].id);
  }
  case 'bag':{
    const owned=info().items||{};
    const packsOwned=packKeys.filter(k=>(owned[k]||0)>0).map(k=>`• ${packNames[k]}: ${owned[k]}`);
    return reply([
      `💳 Credits: ${info().credits}`,
      '',
      '*CONSUMABLES*',
      ...itemKeys.map((k,i)=>`${i+1}. ${itemNames[k]}: ${owned[k]||0}`),
      ...(packsOwned.length?['','*CARD PACKS*',...packsOwned]:[]),
      '',
      `${pre}use <number> [move index]`,
      ...(packsOwned.length?[`${ctx.prefix}openpack [mini|midi|maxi] · ${ctx.prefix}openspack`]:[]),
    ].join('\n'));
  }
  case 'use':{const key=itemKeys[n-1]||a;if(key==='xpBooster'){requireIdle();e.activateBooster(p);return reply('XP Booster active for 10 minutes.');}if(!itemKeys.includes(key))throw Error('Unknown item');const cur=current();if(cur.kind==='pvp')throw Error('Consumables disabled in PvP');if(!(info().items[key]>0))throw Error('Insufficient inventory');const cmd={type:'item',key,index:num(args[1])};result=cur.kind==='wild'?wild.act(g,p,cmd):tower.act(g,p,cmd);if(result.battle.phase!=='cancelled')e.transaction(p,pl=>e.spend(pl,key));break;}
  case 'merge':{requireIdle();if(args.length!==3||new Set(args.map(num)).size!==3)throw Error('Select three distinct card indices');const cards=args.map(x=>owned(num(x)));if(cards.some(c=>!R.isBattleReady(c.id)))throw Error('Merging requires battle-ready cards');if(cards.some(c=>c.id!==cards[0].id||exped.locked(p,c.uid)))throw Error('Cards must be identical and available');const target=R.getCard(R.resolveBattleId(cards[0].id)).mergeTarget;if(!target)throw Error('No higher-rarity version available');const selectedIds=new Set(cards.map(c=>c.uid));const uid=randomUUID();const best=cards.sort((a,b)=>b.level-a.level||b.xp-a.xp)[0];e.transaction(p,pl=>{pl.cards=pl.cards.filter(c=>!cards.some(x=>x.uid===c.uid));pl.cards.push({id:target,uid,level:best.level,xp:best.xp});});if(state.decks[p]?.some(id=>selectedIds.has(id))){
    state.decks[p]=[...new Set(state.decks[p].map(id=>selectedIds.has(id)?uid:id))];
  }return reply('Merged into '+R.getCard(target).name);}
  default:throw Error('Unknown Card Battle command. '+pre+'help');}
  settle(v);
  if(result.playerEvents)result.battle.events=[...result.playerEvents,...result.battle.events.filter(x=>!result.playerEvents.some(y=>JSON.stringify(x)===JSON.stringify(y)))];
  if(result.events)result.battle.events=result.events;
  const outcome=result.outcome;
  if(result.awaitingNext){
    const team=result.battle.sides[0].cards;
    const xp=(result.events.find(e=>e.type==='floorCleared')?.xp||[]).map(x=>{const card=team.find(c=>c.uid===x.uid);return `${card?meta(card).name:'Card'} earned ${x.xp} XP`;}).join('\n');
    return battleReply(result.battle,ctx,`🏰 *CARD TOWER*\n\n━━━━━━━━━━━━━━━━━━\n\n*FLOOR ${result.floor} CLEARED!*\n\nThe enemy has been defeated!\n\n*REWARDS OBTAINED*\n\n${xp||'Card XP retained'}\n\n━━━━━━━━━━━━━━━━━━\n\n*The show goes on!*\n\nType \`${ctx.prefix}next\` to proceed to Floor ${result.floor+1}.`);
  }
  if(outcome&&result.battle?.mode==='tower'){
    if(outcome.cleared)return {text:`🏰 *CARD TOWER*\n\n━━━━━━━━━━━━━━━━━━\n\n*🏆 TOWER CONQUERED!*\n\nIncredible! You have conquered all 10 floors of the Card Tower!\n\n━━━━━━━━━━━━━━━━━━\n*FINAL REWARDS*\n\n- Credits: ${outcome.rewards.credits}\n- Ascension Core: ${outcome.rewards.ascensionCores}\n- Tower Rank: ${outcome.badge}\n\n*RUN SUMMARY*\n\nFloors Cleared: 10/10\nEnemies Defeated: ${outcome.enemiesDefeated}/30`,battle:result.battle};
    return {text:`🏰 *CARD TOWER*\n\n━━━━━━━━━━━━━━━━━━\n\n❌ *FLOOR FAILED!*\n\nYour entire team has been defeated!\n\nYou couldn't clear Floor ${result.floor}.\n\n*RUN SUMMARY*\n\nHighest Floor Cleared: ${outcome.floorsCleared}\nEnemies Defeated: ${outcome.enemiesDefeated}\n\n━━━━━━━━━━━━━━━━━━\n\nYour Tower progress has been reset.\n\nYou can challenge the Tower again tomorrow!`,battle:result.battle};
  }
  return battleReply(result.battle,ctx,[result.dialogue,result.floor?`Floor ${result.floor}`:'',outcomeText(outcome)].filter(Boolean).join('\n'));
}
function tick(state){const v=services(state),notices=[];v.exped.sweep();settle(v);for(const [group,due] of Object.entries(state.nextSpawn)){if(!group.endsWith('@g.us')||Date.now()<due||v.wild.get(group))continue;if(due===0){state.nextSpawn[group]=Date.now()+state.settings.spawnCooldownMs;continue;}state.nextSpawn[group]=Date.now()+state.settings.spawnCooldownMs;if(Math.random()>state.settings.spawnChance)continue;const r=spawnAvailable(v.economy,v.wild,group);const c=v.wild.get(group).card;notices.push({group,...displayCard(`*WILD CARD SPOTTED*\n\n${r.name}\nLv. ${r.level} · ${r.rarity} · ${r.type}\n\n.claim — Challenge`,c.id)});}return notices;}
module.exports={run,services,settle,tick};
