const R=require('./registry.cjs'),path=require('node:path'),fs=require('node:fs');
const W=1080,H=607;
const rarity={Common:'#e1e5ed',Uncommon:'#71dc8a',Rare:'#56a8ff','Super Rare':'#b28aff','SS Rare':'#ffd35b','Ultra Rare':'#ff6b6b'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const img=p=>`data:image/png;base64,${fs.readFileSync(p).toString('base64')}`;
const shouldFlipSprite=(side,meta)=>{
  if(meta?.spriteFacing==='front') return false;
  return side===1;
};
function towerArena(floor){const n=Math.max(1,Math.min(10,Number(floor)||1));return path.join(__dirname,'arenas','tower',`floor-${n}.jpg`);}
function scene(b,{dialogue,arena=b?.mode==='tower'?towerArena(b.towerFloor):path.join(__dirname,'arenas/ruins.png'),effectsEnabled=false}={}){
  if(!b||b.sides?.length!==2)throw Error('Invalid battle state');
  const cards=b.sides.map(s=>s.cards[s.active]);
  const meta=cards.map(c=>R.getCard(R.resolveBattleId(c.id)));
  const text=(x,y,s,size=24,anchor='start',fill='#fff')=>`<text x="${x}" y="${y}" font-family="sans-serif" font-weight="600" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${esc(s)}</text>`;
  let out=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><image width="1080" height="607" preserveAspectRatio="none" xlink:href="${img(arena)}"/>`;
  for(let i=0;i<2;i++){
    const c=cards[i],m=meta[i],x=i?730:18,col=rarity[m.rarity]||'#e1e5ed',ratio=Math.max(0,Math.min(1,c.hp/c.stats.HP));
    out+=`<path d="M${x+12} 18 H${x+308} L${x+330} 46 L${x+308} 99 H${x+12} L${x} 81 V35Z" fill="#121a2b" stroke="#bcc9dc" stroke-width="3"/><rect x="${x+17}" y="78" width="296" height="12" rx="5" fill="#303746"/><rect x="${x+17}" y="78" width="${296*ratio}" height="12" rx="5" fill="${ratio>.5?'#9cfb4d':ratio>.2?'#ffc24d':'#f65c63'}"/>`+text(x+22,43,m.name,22)+text(x+22,66,`Lv. ${c.level} · ${m.type}`,17)+text(x+310,66,m.rarity,15,'end',col)+text(x+165,118,`${c.hp} / ${c.stats.HP} HP`,19,'middle');
    const sx=i?640:85;
    const flip=shouldFlipSprite(i,m);
    out+=`<ellipse cx="${sx+175}" cy="424" rx="112" ry="13" fill="#10151e" opacity=".35"/><g ${flip?'transform="translate(1630 0) scale(-1 1)"':''} opacity="${c.hp===0?.45:1}"><image x="${sx}" y="132" width="350" height="300" xlink:href="${img(R.spritePath(c.id))}"/></g>`;
    out+=text(x+18,144,Object.keys(c.status||{}).join(' · '),15,'start','#fff0b0');
    for(let j=0;j<b.sides[i].cards.length;j++)out+=`<circle cx="${x+24+j*23}" cy="160" r="7" fill="${b.sides[i].cards[j].hp>0?col:'#343844'}" stroke="#152030"/>`;
  }
  if(effectsEnabled) out+=require('./effects.cjs').effect(b);
  const names=new Map(b.sides.flatMap(s=>s.cards.map(c=>[c.uid,R.getCard(R.resolveBattleId(c.id)).name])));
  const lines=(b.events||[]).map(e=>{
    switch(e.type){
      case'attack':return `${names.get(e.card)} used ${e.move}! ${e.amount} damage${e.critical?' — critical!':''}.`;
      case'heal':return `${names.get(e.card)} recovered ${e.amount} HP!`;
      case'switch':return `${names.get(e.card)} entered the battle!`;
      case'status':return `${names.get(e.card)} is affected by ${e.status}!`;
      case'statusDamage':return `${names.get(e.card)} took ${e.amount} ${e.status} damage.`;
      case'desperate':return `Desperate Strike! ${e.damage} damage, ${e.recoil} recoil.`;
      case'result':return e.winner?`${e.winner} wins!`:'Draw!';
      case'timeout':return 'Battle cancelled due to inactivity.';
      case'stun':case'silence':return `${names.get(e.card)} cannot act!`;
      default:return '';
    }
  }).filter(Boolean);
  const heading=b.phase==='ended'?'BATTLE COMPLETE':b.phase==='cancelled'?'BATTLE CANCELLED':b.phase==='replacement'?`${b.sides[b.turn].id} — CHOOSE A CARD`:`${b.sides[b.turn].id} — YOUR TURN`;
  let message=dialogue??(lines.join(' ')||`${meta[0].name} faced ${meta[1].name}!`);
  const words=String(message).split(/\s+/),wrapped=[''];
  for(const word of words){if((wrapped.at(-1)+' '+word).length>76&&wrapped.at(-1))wrapped.push(word);else wrapped[wrapped.length-1]+=(wrapped.at(-1)?' ':'')+word;}
  if(wrapped.length>2){wrapped.length=2;wrapped[1]=wrapped[1].slice(0,73)+'…';}
  out+=`<path d="M25 465 H1055 L1065 475 V582 L1055 592 H25 L15 582 V475Z" fill="#101522" stroke="#d0d7e2" stroke-width="3"/>`+text(40,492,heading,18,'start','#e0bd77')+wrapped.map((s,i)=>text(40,527+i*32,s,23)).join('')+'</svg>';
  return out;
}
async function renderBattle(b,opts={}){const svg=Buffer.from(scene(b,opts));let canvas;try{canvas=require('@napi-rs/canvas')}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}if(canvas){const c=canvas.createCanvas(W,H),ctx=c.getContext('2d');ctx.drawImage(await canvas.loadImage(svg),0,0);return c.toBuffer('image/png');}return require('sharp')(svg).png().toBuffer();}
const deckPalette={bg:'#ead1ad',paper:'#fff5df',paper2:'#f5dfba',brown:'#5a321e',brown2:'#7a4a2b',gold:'#d7a43c',gold2:'#f5d889',ink:'#442617'};
const deckRarity={Common:'#766f66',Uncommon:'#43865a',Rare:'#347db0','Super Rare':'#7d4daf','SS Rare':'#b2841e','Ultra Rare':'#b6423e'};
const artworkCache=new Map(),artworkInflight=new Map(),deckRenderCache=new Map(),ARTWORK_CACHE_LIMIT=96,DECK_CACHE_LIMIT=24;
function rounded(ctx,x,y,w,h,r){const q=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+q,y);ctx.arcTo(x+w,y,x+w,y+h,q);ctx.arcTo(x+w,y+h,x,y+h,q);ctx.arcTo(x,y+h,x,y,q);ctx.arcTo(x,y,x+w,y,q);ctx.closePath();}
function fitText(ctx,value,maxWidth,size=28,min=15){let textValue=String(value||''),fontSize=size;while(fontSize>min){ctx.font=`700 ${fontSize}px sans-serif`;if(ctx.measureText(textValue).width<=maxWidth)break;fontSize--;}if(ctx.measureText(textValue).width>maxWidth){while(textValue.length>2&&ctx.measureText(textValue+'…').width>maxWidth)textValue=textValue.slice(0,-1);textValue+='…';}return {text:textValue,size:fontSize};}
function drawCentered(ctx,value,x,y,maxWidth,size=28,color=deckPalette.ink){const fitted=fitText(ctx,value,maxWidth,size);ctx.font=`700 ${fitted.size}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(fitted.text,x,y);}
function drawBoard(ctx,w,h){
  const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,deckPalette.bg);gradient.addColorStop(.18,'#f0d9b6');gradient.addColorStop(1,'#cfa67b');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  rounded(ctx,38,28,w-76,h-56,42);ctx.fillStyle=deckPalette.paper;ctx.fill();ctx.lineWidth=10;ctx.strokeStyle=deckPalette.gold;ctx.stroke();
  rounded(ctx,58,48,w-116,h-96,32);ctx.lineWidth=4;ctx.strokeStyle=deckPalette.brown2;ctx.stroke();
  rounded(ctx,72,62,w-144,h-124,26);ctx.lineWidth=2;ctx.strokeStyle=deckPalette.gold2;ctx.stroke();
}
function rememberArtwork(url,buffer){
  artworkCache.delete(url);artworkCache.set(url,buffer);
  while(artworkCache.size>ARTWORK_CACHE_LIMIT)artworkCache.delete(artworkCache.keys().next().value);
}
async function artworkBuffer(url,fetchImpl){
  if(artworkCache.has(url)){const cached=artworkCache.get(url);rememberArtwork(url,cached);return cached;}
  if(artworkInflight.has(url))return artworkInflight.get(url);
  const pending=(async()=>{try{const response=await fetchImpl(url,{signal:AbortSignal.timeout(2500)});if(!response.ok)return null;const buffer=Buffer.from(await response.arrayBuffer());rememberArtwork(url,buffer);return buffer;}catch{return null;}finally{artworkInflight.delete(url);}})();
  artworkInflight.set(url,pending);return pending;
}
async function artworkImage(canvas,card,fetchImpl=globalThis.fetch){
  const url=card.artwork?.imageUrl;
  if(url&&typeof fetchImpl==='function'){
    const buffer=await artworkBuffer(url,fetchImpl);
    if(buffer){try{return await canvas.loadImage(buffer);}catch{artworkCache.delete(url);}}
  }
  // A battle-ready card still has a local sprite when remote artwork is unavailable.
  try{return await canvas.loadImage(R.spritePath(card.battleId||card.id));}catch{return null;}
}
async function artworkImages(canvas,cards,fetchImpl){return Promise.all(cards.map(card=>artworkImage(canvas,card,fetchImpl)));}
function drawContained(ctx,image,x,y,w,h){
  ctx.save();rounded(ctx,x,y,w,h,12);ctx.clip();ctx.fillStyle='#ead8b8';ctx.fillRect(x,y,w,h);
  if(image){
    const cover=Math.max(w/image.width,h/image.height),cw=image.width*cover,ch=image.height*cover;ctx.globalAlpha=.18;ctx.filter='blur(12px)';ctx.drawImage(image,x+(w-cw)/2,y+(h-ch)/2,cw,ch);ctx.filter='none';ctx.globalAlpha=1;
    const scale=Math.min(w/image.width,h/image.height),dw=image.width*scale,dh=image.height*scale;ctx.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  }else{const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#ddc497');g.addColorStop(1,'#8f6947');ctx.fillStyle=g;ctx.fillRect(x,y,w,h);drawCentered(ctx,'ART',x+w/2,y+h/2,w-20,32,'#fff4da');}
  ctx.restore();
}
function drawDeckCard(ctx,card,image,x,y,w,h,{compact=false}={}){
  const color=deckRarity[card.rarity]||deckPalette.gold,footer=Math.max(compact?68:92,Math.min(compact?92:116,h*.25)),artH=h-footer;
  ctx.save();ctx.shadowColor='rgba(70,40,20,.24)';ctx.shadowBlur=10;ctx.shadowOffsetY=5;
  drawContained(ctx,image,x,y,w,artH);
  ctx.shadowColor='transparent';ctx.fillStyle='rgba(255,245,223,.96)';ctx.fillRect(x,y+artH,w,footer);
  const badgeW=Math.min(58,w*.22),badgeH=Math.min(44,h*.14);
  rounded(ctx,x+8,y+8,badgeW,badgeH,9);ctx.fillStyle=deckPalette.brown;ctx.fill();drawCentered(ctx,String(card.index).padStart(2,'0'),x+8+badgeW/2,y+8+badgeH/2,Math.min(50,w*.19),Math.max(16,Math.min(24,w*.08)),'#fff8e8');
  const nameSize=Math.max(18,Math.min(compact?27:31,w*.09));drawCentered(ctx,card.name,x+w/2,y+artH+footer*.34,w-18,nameSize,deckPalette.brown);
  const multiple=card.copies?.length>1;const tier=multiple?`${card.rarity} ×${card.copies.length}`:`${card.rarity}  ·  LV. ${card.level}`;const size=Math.max(14,Math.min(compact?20:22,w*.065));drawCentered(ctx,tier,x+w/2,y+artH+footer*(multiple?.54:.75),w-18,size,color);if(multiple){const levels=card.copies.slice(0,6).map(c=>c.level).join(', ');drawCentered(ctx,`Lv. ${levels}${card.copies.length>6?' +'+(card.copies.length-6):''}`,x+w/2,y+artH+footer*.83,w-18,size,deckPalette.brown);}
  ctx.restore();
}
function drawEmptySlot(ctx,index,x,y,w,h){ctx.save();ctx.setLineDash([14,10]);rounded(ctx,x,y,w,h,16);ctx.fillStyle='rgba(240,219,182,.45)';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#b98b49';ctx.stroke();ctx.setLineDash([]);drawCentered(ctx,String(index).padStart(2,'0'),x+w/2,y+h/2-22,w-40,40,deckPalette.brown2);drawCentered(ctx,'EMPTY SLOT',x+w/2,y+h/2+30,w-40,25,'#9b7448');ctx.restore();}
async function renderDeck(view,{fetchImpl=globalThis.fetch}={}){
  const cacheKey=fetchImpl===globalThis.fetch?JSON.stringify([view.kind,view.player,view.page,view.pages,view.total,view.cards.map(card=>[card.uid||card.id,card.id,card.battleId,card.artwork?.imageUrl,card.name,card.rarity,card.level,card.hp,card.index,card.copies])]):null;
  if(cacheKey&&deckRenderCache.has(cacheKey)){const cached=deckRenderCache.get(cacheKey);deckRenderCache.delete(cacheKey);deckRenderCache.set(cacheKey,cached);return cached;}
  const canvas=require('@napi-rs/canvas'),battle=view.kind==='battle',width=battle?1080:1200,height=battle?1350:1600,c=canvas.createCanvas(width,height),ctx=c.getContext('2d');drawBoard(ctx,width,height);
  drawCentered(ctx,battle?'BATTLE DECK':`${String(view.player||'PLAYER').toUpperCase()}'S DECK`,width/2,battle?104:92,width-180,battle?60:54,deckPalette.brown);
  drawCentered(ctx,battle?`${String(view.player||'PLAYER').toUpperCase()}  ·  ${view.total}/4 CARDS`:`PAGE ${view.page} / ${view.pages}  ·  ${view.total} CARDS`,width/2,battle?166:146,width-240,battle?27:25,deckPalette.brown2);
  const images=await artworkImages(canvas,view.cards,fetchImpl);
  if(battle){const cardW=390,cardH=490,gapX=36,gapY=34,startX=(width-cardW*2-gapX)/2,startY=215;for(let i=0;i<4;i++){const x=startX+(i%2)*(cardW+gapX),y=startY+Math.floor(i/2)*(cardH+gapY);if(view.cards[i])drawDeckCard(ctx,view.cards[i],images[i],x,y,cardW,cardH);else drawEmptySlot(ctx,i+1,x,y,cardW,cardH);}}
  else{
    const count=Math.max(1,Math.min(12,view.cards.length));
    const columns=count===1?1:count<=4?2:3,rows=Math.ceil(count/columns),gapX=30,gapY=26;
    const areaX=102,areaY=190,areaW=width-204,areaH=height-290;
    const cardW=(areaW-gapX*(columns-1))/columns,cardH=(areaH-gapY*(rows-1))/rows;
    const lastRow=count%columns||columns;
    view.cards.forEach((card,i)=>{
      const row=Math.floor(i/columns),items=row===rows-1?lastRow:columns;
      const rowWidth=items*cardW+(items-1)*gapX,startX=(width-rowWidth)/2;
      drawDeckCard(ctx,card,images[i],startX+(i%columns)*(cardW+gapX),areaY+row*(cardH+gapY),cardW,cardH,{compact:count>4});
    });
  }
  const output=c.toBuffer('image/jpeg',84);
  if(cacheKey&&images.every(Boolean)){deckRenderCache.set(cacheKey,output);while(deckRenderCache.size>DECK_CACHE_LIMIT)deckRenderCache.delete(deckRenderCache.keys().next().value);}
  return output;
}
module.exports={scene,renderBattle,renderDeck,towerArena,shouldFlipSprite,W,H,_artworkCache:artworkCache,_deckRenderCache:deckRenderCache};
