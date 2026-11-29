import type { PlayerProfile, BotReplyPayload } from '../src/shared/botSchema.ts';
export const COSMETICS = [
 {id:'ember',name:'Ember background',kind:'background',color:'#421719',accent:'#fb923c',price:8000},
 {id:'midnight',name:'Midnight background',kind:'background',color:'#101b3f',accent:'#93c5fd',price:8000},
 {id:'forest',name:'Forest background',kind:'background',color:'#12352a',accent:'#6ee7b7',price:8000},
 {id:'gold',name:'Gold avatar frame',kind:'frame',color:'#eab308',accent:'#fde68a',price:5000},
 {id:'violet',name:'Violet avatar frame',kind:'frame',color:'#a78bfa',accent:'#ddd6fe',price:5000},
] as const;
export function cosmeticCommand(p:PlayerProfile,args:string[],prefix:string,transaction:(p:PlayerProfile,reason:string,amount:number)=>void):BotReplyPayload {
 const action=(args[0]||'shop').toLowerCase(), id=(args[1]||'').toLowerCase();
 const item=COSMETICS.find(x=>x.id===id)||COSMETICS[Number(id)-1];
 const owned=p.cosmeticsOwned||[];
 const reply=(text:string,error=false):BotReplyPayload=>({text,handler:'Cosmetics',...(error?{status:'error' as const}:{})});
 if(action==='buy'||action==='equip'){
  if(!item)return reply('Choose a valid cosmetic number or ID.',true);
  if(action==='buy'){
   if(owned.includes(item.id))return reply('You already own this cosmetic.',true);
   if(!Number.isFinite(p.wallet)||p.wallet<item.price)return reply('❌ Not enough coins.',true);
   p.wallet-=item.price;p.cosmeticsOwned=[...owned,item.id];transaction(p,`Cosmetic: ${item.name}`,-item.price);
   return reply(`✅ Purchased ${item.name}.\n\n${prefix}cosmetics equip ${item.id}`);
  }
  if(!owned.includes(item.id))return reply('You do not own this cosmetic.',true);
  if(item.kind==='background')p.cosmeticBackground=item.id;else p.cosmeticFrame=item.id;
  return reply(`✅ Equipped ${item.name}. View it with ${prefix}p.`);
 }
 if(action==='unequip'){if(id==='background')delete p.cosmeticBackground;else if(id==='frame')delete p.cosmeticFrame;else return reply(`Use ${prefix}cosmetics unequip background or frame.`,true);return reply('✅ Cosmetic unequipped.');}
 if(!['shop','owned','info'].includes(action))return reply(`Use ${prefix}cosmetics info.`,true);
 if(action==='info')return reply(`*「 🎨 COSMETICS GUIDE 」*\n\nBuy permanent profile backgrounds and avatar frames with wallet coins. Equip only items you own. Backgrounds temporarily override custom covers; unequipping restores your cover.\n\n${prefix}cosmetics shop · ${prefix}cosmetics owned\n${prefix}cosmetics buy <id> · ${prefix}cosmetics equip <id>\n${prefix}cosmetics unequip background/frame`);
 const rows=COSMETICS.map((x,i)=>({x,i})).filter(({x})=>action!=='owned'||owned.includes(x.id)).map(({x,i})=>`${i+1}. ${x.name} — ${owned.includes(x.id)?'Owned':x.price.toLocaleString('en-US')+' coins'}${[p.cosmeticBackground,p.cosmeticFrame].includes(x.id)?' ✓':''}`);
 return reply(`*「 🎨 ${action==='owned'?'MY COSMETICS':'COSMETICS SHOP'} 」*\n\n💰 Wallet: ${p.wallet.toLocaleString('en-US')}\n\n─────────────\n\n${rows.join('\n\n')||'No cosmetics owned.'}\n\n─────────────\n\n${prefix}cosmetics ${action==='owned'?'equip':'buy'} <number> · ${prefix}cosmetics info`);
}
