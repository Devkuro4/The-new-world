export type DeltaOp={path:string[];op:'set';value:unknown}|{path:string[];op:'delete'};
const object=(x:any):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
export function stateDelta(previous:string,next:string):DeltaOp[]{
  const old=JSON.parse(previous),updated=JSON.parse(next),ops:DeltaOp[]=[];
  function visit(a:any,b:any,p:string[]){
    if(Object.is(a,b))return;
    if(object(a)&&object(b)&&p.length<4){for(const k of Object.keys(a))if(!Object.hasOwn(b,k))ops.push({path:[...p,k],op:'delete'});for(const k of Object.keys(b))if(!Object.hasOwn(a,k))ops.push({path:[...p,k],op:'set',value:b[k]});else visit(a[k],b[k],[...p,k]);return;}
    if(JSON.stringify(a)!==JSON.stringify(b))ops.push({path:p,op:'set',value:b});
  }
  if(!object(old)||!object(updated))throw Error('Bot snapshot must be a JSON object.');visit(old,updated,[]);return ops;
}
