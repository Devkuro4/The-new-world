const assert=require('node:assert/strict');const {Economy,ODDS,RARITIES,rollRarity}=require('./economy.cjs');
assert.deepEqual(RARITIES,['Common','Uncommon','Rare','Super Rare','SS Rare','Ultra Rare']);
for(const [kind,odds] of Object.entries(ODDS)){const counts={};for(let n=0;n<10000;n++){const r=rollRarity(kind,n);counts[r]=(counts[r]??0)+1;}assert.deepEqual(Object.values(counts),odds.filter(Boolean));}
let time=0;const e=new Economy({now:()=>time,random:()=>0});assert.throws(()=>e.buy('p',1,1));e.grant('p','start',{credits:9500,items:{xpBooster:1}});assert.equal(e.grant('p','start',{credits:1000}).duplicate,true);
e.buy('p',1,1);e.buy('p',1,2);e.buy('p',1,3);e.buy('p',1,4);
assert.equal(e.info('p').credits,0);
assert.equal(e.open('p','miniUniversal').cards.length,3);
assert.equal(e.open('p','midiUniversal').cards.length,5);
assert.equal(e.open('p','maxiUniversal').cards.length,7);
const superOpen=e.open('p','super');assert.equal(superOpen.cards.length,4);assert.equal(superOpen.bonus,false);assert.ok(superOpen.cards.every(c=>!['Common','Uncommon'].includes(c.rarity)));
assert.equal(new Set(e.collection('p').map(c=>c.uid)).size,19);
assert.throws(()=>e.open('p','super'));assert.throws(()=>e.buy('p',1,5));
e.activateBooster('p');assert.equal(e.xpMultiplier('p'),2);assert.throws(()=>e.activateBooster('p'));time=600000;assert.equal(e.xpMultiplier('p'),1);assert.deepEqual(new Economy({state:e.snapshot()}).collection('p'),e.collection('p'));const before=e.info('p');assert.throws(()=>e.grant('p','bad',{credits:10,items:{invalid:1}}));assert.deepEqual(e.info('p'),before);console.log('Economy tests passed');
