const A=require('node:assert/strict');
const adapter=require('./adapter.cjs');
const renderer=require('./renderer.cjs');
const R=require('./registry.cjs');

(async()=>{
  const roster=R.list().slice(0,13);
  const cards=roster.map((card,index)=>({id:card.id,uid:`owned-${index+1}`,level:5+index,xp:0}));
  const state={economy:{players:{p:{credits:0,items:{},cards,receipts:{},boostUntil:0}}}};
  const ctx={player:'p',group:'g',prefix:'.',label:id=>id};
  const page1=adapter.run(state,ctx,'deck',[]);
  A.equal(page1.deckVisual.kind,'collection');
  A.equal(page1.deckVisual.cards.length,12);
  A.equal(page1.deckVisual.pages,2);
  const page2=adapter.run(state,ctx,'deck',['2']);
  A.equal(page2.deckVisual.cards.length,1);
  A.equal(page2.deckVisual.cards[0].index,13);

  adapter.run(state,ctx,'battledeck',['1','2','3','4']);
  A.equal(adapter.services(state).selected('p').length,4);
  A.throws(()=>adapter.run(state,ctx,'battledeck',['1','2','3','4','5']),/1–4/);
  const battleDeck=adapter.run(state,ctx,'battledeck',[]);
  A.equal(battleDeck.deckVisual.kind,'battle');
  A.equal(battleDeck.deckVisual.cards.length,4);
  A.match(battleDeck.text,/1 │ .+\n   Lv\.\d+ · HP \d+\/\d+ · ATK \d+/);
  A.doesNotMatch(battleDeck.text,/XP|ID/);

  const noNetwork=async()=>{throw Error('offline test');};
  const collectionImage=await renderer.renderDeck(page1.deckVisual,{fetchImpl:noNetwork});
  A.equal(collectionImage.readUInt32BE(16),1200);
  A.equal(collectionImage.readUInt32BE(20),1600);
  const singleCardPage=await renderer.renderDeck(page2.deckVisual,{fetchImpl:noNetwork});
  A.equal(singleCardPage.readUInt32BE(16),1200);
  A.equal(singleCardPage.readUInt32BE(20),1600);
  const battleImage=await renderer.renderDeck(battleDeck.deckVisual,{fetchImpl:noNetwork});
  A.equal(battleImage.readUInt32BE(16),1080);
  A.equal(battleImage.readUInt32BE(20),1350);
  console.log('Deck image and four-card Battle Deck tests passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
