/** One in-flight durable write, coalescing callers into the next snapshot.
 * Every caller still waits until a snapshot including its changes is committed. */
export function coalescedSave(write:()=>Promise<void>) {
  type Waiter={resolve:()=>void;reject:(err:unknown)=>void};
  let queued:Waiter[]=[]; let running=false;
  async function drain(){
    if(running)return;running=true;
    try{while(queued.length){const batch=queued;queued=[];try{await write();for(const w of batch)w.resolve();}catch(err){for(const w of batch)w.reject(err);}}}
    finally{running=false;}
  }
  return ()=>new Promise<void>((resolve,reject)=>{queued.push({resolve,reject});if(!running)queueMicrotask(()=>void drain());});
}
