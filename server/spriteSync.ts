import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {cloudEnabled,readCloud,writeCloud} from './supabaseStore.ts';
const require=createRequire(import.meta.url);
const registry=require('./cardBattle/registry.cjs');
const movesRegistry=require('./cardBattle/moves.cjs');
const root=path.resolve(process.cwd(),'server/cardBattle');
const indexKey='battle-sprite-index-v1';
type Variant={card:any;catalogId:string;moves:any[];png:string};
let chain=Promise.resolve();
const idKey=(id:string)=>`battle-sprite-v1:${id}`;
function validate(v:Variant){
 if(!/^[a-zA-Z0-9_-]+$/.test(v.card.id)||v.card.sprite!==`sprites/${v.card.id}.png`)throw Error('Invalid sprite ID');
 registry.getCollectible(`catalog:${v.catalogId}`);
 const bytes=Buffer.from(v.png,'base64');
 if(bytes.length<100||bytes.length>5_000_000||!bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw Error('Invalid PNG');
 return bytes;
}
function install(v:Variant){
 const bytes=validate(v);fs.mkdirSync(path.join(root,'sprites'),{recursive:true});
 const target=path.join(root,v.card.sprite);fs.writeFileSync(target+'.tmp',bytes);fs.renameSync(target+'.tmp',target);
 registry.register(v.card,v.catalogId);movesRegistry.register(v.card.id,v.moves);
 try{require('./cardBattle/renderer.cjs')._deckRenderCache.clear();}catch{}
}
export async function restoreUploadedSprites(){
 if(!cloudEnabled)return;
 const raw=await readCloud(indexKey);if(!raw)return;
 const ids=JSON.parse(raw);if(!Array.isArray(ids))throw Error('Invalid sprite index');
 for(const id of ids){const data=await readCloud(idKey(id));if(!data)throw Error('Missing saved sprite '+id);install(JSON.parse(data));}
}
export function saveUploadedSprite(v:Variant):Promise<void>{
 const task=chain.then(async()=>{
  validate(v);
  if(cloudEnabled){const raw=await readCloud(indexKey);const ids:string[]=raw?JSON.parse(raw):[];await writeCloud(idKey(v.card.id),JSON.stringify(v));if(!ids.includes(v.card.id))await writeCloud(indexKey,JSON.stringify([...ids,v.card.id]));}
  else{
   const file=path.join(root,'uploaded-variants.json');const existing:Record<string,Variant>=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};existing[v.card.id]=v;fs.writeFileSync(file+'.tmp',JSON.stringify(existing));fs.renameSync(file+'.tmp',file);
  }
  install(v);
 });chain=task.catch(()=>{});return task;
}
export function restoreLocalUploadedSprites(){if(cloudEnabled)return;const file=path.join(root,'uploaded-variants.json');if(fs.existsSync(file))for(const v of Object.values(JSON.parse(fs.readFileSync(file,'utf8'))) as Variant[])install(v);}
