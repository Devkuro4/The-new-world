const catalog=require('./moves.json');
const registry=require('./registry.cjs');
const towerMonsters=require('./towerMonsters.cjs');
const characters=require('./characters.json'),characterMoves=require('./characterMoves.cjs');
for(const character of characters){
  const names=characterMoves.get(character.name),moves=catalog[character.id];
  if(!names||names.length!==9||!moves||moves.length!==9)throw Error(`Missing character moves: ${character.name}`);
  moves.forEach((move,index)=>{move.name=names[index];if(move.category!=='healing')move.kind=characterMoves.kind(character.name);});
}
const moveId=id=>towerMonsters.has(id)?towerMonsters.moveTemplate(id):registry.moveTemplate(registry.resolveBattleId(id));
function all(id){const battleId=moveId(id);return structuredClone(catalog[battleId]);}
function register(id,moves){if(!id||!Array.isArray(moves)||moves.length!==9)throw Error('Invalid move registration');catalog[id]=structuredClone(moves);return all(id);}
function available(id,level){registry.statsAt(id,level);const battleId=moveId(id);return structuredClone(catalog[battleId].filter(m=>m.level<=level));}
function initial(id,level=1){return available(id,level).filter(m=>m.level===1).map(m=>m.id);}
function validateLoadout(id,level,ids){const pool=available(id,level);if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length>5||ids.some(x=>!pool.some(m=>m.id===x)))throw Error('Invalid loadout');const moves=ids.map(x=>pool.find(m=>m.id===x));if(moves.filter(m=>m.category==='attack').length!==3||moves.filter(m=>m.category==='healing').length!==1||moves.filter(m=>m.category==='ultimate').length>1)throw Error('Invalid slot categories');return moves;}
function equip(id,level,ids,learn,forget){const next=[...ids];if(forget==null){next.push(learn);}else{const i=next.indexOf(forget);if(i<0)throw Error('Move not equipped');next[i]=learn;}validateLoadout(id,level,next);return next;}
const statuses={burn:{duration:4,hpFraction:.05},badlyBurned:{duration:4,hpFraction:.075},poison:{duration:4,hpFraction:.075},badlyPoisoned:{duration:4,hpFraction:.10},chilled:{duration:4,speedMultiplier:.75},stun:{duration:4,skipChance:.6},silence:{duration:2,blocksAttack:true}};
function applyStatus(current,key){if(!statuses[key])throw Error('Unknown status');const next={...current};const family=['burn','badlyBurned'].includes(key)?['burn','badlyBurned']:['poison','badlyPoisoned'].includes(key)?['poison','badlyPoisoned']:null;if(family){if(next[family[1]]||next[family[0]])key=family[1];for(const k of family)delete next[k];}if(key==='silence'){next.silence=statuses.silence.duration;return next;}next[key]=(next[key]||0)+statuses[key].duration;return next;}
function tickCooldowns(cooldowns){return Object.fromEntries(Object.entries(cooldowns).map(([k,v])=>[k,Math.max(0,v-1)]));}
module.exports={all,register,available,initial,validateLoadout,equip,statuses,applyStatus,tickCooldowns};
