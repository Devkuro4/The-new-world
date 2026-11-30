const fs = require('node:fs');
const path = require('node:path');
const cards = require('./characters.json');
const artworkIds = require('./card-artwork-map.json');
const collectibleCards = require('./mazoku-cards.json');
const towerMonsters = require('./towerMonsters.cjs');
const artworkById = new Map(collectibleCards.map(card => [card.card_id, card]));
const battleByArtworkId = new Map(Object.entries(artworkIds).map(([battleId, artworkId]) => [artworkId, battleId]));
const types = ['Strength','Agility','Arcane','Vitality'];
const rarities = ['Common','Uncommon','Rare','Super Rare','SS Rare','Ultra Rare'];
const LEGACY_RARITIES = { Epic: 'Super Rare', Legendary: 'SS Rare', Mythical: 'SS Rare', Celestial: 'Ultra Rare' };
const normalizeRarity = r => LEGACY_RARITIES[r] || r;
const byId = new Map(cards.map(c => [c.id,c]));
const matchups = [[1,.5,1.5,.5],[1.5,1,.5,1.5],[.5,1.5,1,1.5],[1.5,.5,.5,1]];
function multiplier(a,b){if(!types.includes(a)||!types.includes(b))throw Error('Unknown type');return matchups[types.indexOf(a)][types.indexOf(b)];}
function evolution(id){const m=/^evolved:(\d+):(.+)$/.exec(id);if(!m)return null;const rank=Number(m[1]),base=m[2];if(!byId.has(base)&&!base.startsWith('catalog:'))throw Error('Invalid evolution');const original=byId.has(base)?getCard(base):getCollectible(base);const start=rarities.indexOf(original.rarity);if(rank<=start||rank>=rarities.length)throw Error('Invalid evolution rarity');return {base,rank,steps:rank-start,original};}
function variantKey(id){const e=evolution(id);if(e)return `evolved:${e.rank}:${variantKey(e.base)}`;return byId.has(id)?(artworkIds[id]?`catalog:${artworkIds[id]}`:id):id;}
function mergeNext(id){const e=evolution(id),base=e?.base||id,original=e?.original||(base.startsWith('catalog:')?getCollectible(base):getCard(base));const rank=(e?.rank??rarities.indexOf(original.rarity))+1;if(rank>=rarities.length)throw Error('Card is already at maximum rarity');const ready=isBattleReady(base),canonical=ready?resolveBattleId(base):base;return `evolved:${rank}:${canonical}`;}
function moveTemplate(id){return evolution(id)?.base||id;}
function getCard(id){const e=evolution(id);if(e){const c=structuredClone(e.original);c.id=id;c.rarity=rarities[e.rank];if(c.baseStats)for(const k of ['HP','ATK','ARC','DEF'])c.baseStats[k]=Math.round(c.baseStats[k]*(1+e.steps*.12));return c;}const c=towerMonsters.has(id)?towerMonsters.get(id):byId.get(id);if(!c)throw Error('Unknown card');const copy=structuredClone(c);copy.rarity=normalizeRarity(copy.rarity);return copy;}
const collectibleId=cardId=>`catalog:${cardId}`;
const catalogRarity=rarity=>({C:'Common',UC:'Uncommon',R:'Rare',SR:'Super Rare',SSR:'SS Rare',UR:'Ultra Rare'})[rarity];
function getCollectible(id){
  const raw=id.startsWith('catalog:')?id.slice(8):id;
  const card=artworkById.get(raw);
  if(!card)throw Error('Unknown collectible card');
  const battleId=battleByArtworkId.get(card.card_id);
  return {id:collectibleId(card.card_id),catalogId:card.card_id,name:card.character_name,series:card.series,
    rarity:catalogRarity(card.rarity),catalogRarity:card.rarity,imageUrl:card.image_url,pageUrl:card.card_url,
    battleId,battleReady:Boolean(battleId)};
}
function resolveBattleId(id){const e=evolution(id);if(e){resolveBattleId(e.base);return id;}if(byId.has(id)||towerMonsters.has(id))return id;const c=getCollectible(id);if(!c.battleId)throw Error('Card is not battle-ready');return c.battleId;}
function isBattleReady(id){try{resolveBattleId(id);return true;}catch{return false;}}
function statsAt(id,level){if(!Number.isInteger(level)||level<1||level>100)throw Error('Invalid level');const s=getCard(resolveBattleId(id)).baseStats;s.HP+=5*(level-1);for(const key of ['ATK','ARC','DEF'])s[key]+=Math.floor(s[key]*(level-1)*0.005);return s;}
function spritePath(id){return path.join(__dirname,getCard(resolveBattleId(id)).sprite);}
function cardArtwork(id){const e=evolution(id);if(e)return cardArtwork(e.base);
  if(towerMonsters.has(id))return undefined;
  const raw=id.startsWith('catalog:')?id.slice(8):artworkIds[id];
  const card = artworkById.get(raw);
  return card ? { imageUrl: card.image_url, pageUrl: card.card_url } : undefined;
}
function validate(){if(byId.size!==cards.length||artworkById.size!==collectibleCards.length)throw Error('Duplicate IDs');for(const c of cards){if(!types.includes(c.type)||!rarities.includes(normalizeRarity(c.rarity))||!fs.existsSync(spritePath(c.id)))throw Error('Invalid card '+c.id);if(c.mergeTarget){const target=getCard(c.mergeTarget);if(rarities.indexOf(target.rarity)!==rarities.indexOf(normalizeRarity(c.rarity))+1)throw Error('Invalid merge');}}for(const c of collectibleCards){if(!catalogRarity(c.rarity)||!/^https:\/\/cdn7\.mazoku\.cc\/cards\//.test(c.image_url))throw Error('Invalid collectible '+c.card_id);}return cards.length;}
function register(card,artworkId){if(!card?.id||!artworkById.has(artworkId))throw Error('Invalid battle card registration');const prior=byId.get(card.id);if(prior)Object.assign(prior,structuredClone(card));else{cards.push(structuredClone(card));byId.set(card.id,cards.at(-1));}artworkIds[card.id]=artworkId;battleByArtworkId.set(artworkId,card.id);return getCard(card.id);}
module.exports={variantKey,mergeNext,moveTemplate,getCard,getCollectible,statsAt,spritePath,cardArtwork,resolveBattleId,isBattleReady,multiplier,validate,rarities,normalizeRarity,
  register,list:()=>structuredClone(cards).map(c=>({...c,rarity:normalizeRarity(c.rarity)})),towerList:towerMonsters.list,collectibleList:()=>collectibleCards.map(c=>getCollectible(c.card_id))};
