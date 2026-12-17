// A successful IQ probe proves request/response traffic, not unsolicited message delivery.
export class SocketGuardian {
  openedAt=0; lastUpsertAt=0; lastExternalAt=0; sends=0; failures=0;
  lastProbeAt=0; lastProbeOk: boolean|null=null; lastRecoveryAt=0; recoveryReason='';
  recoveries=0; pending=new Map<symbol,number>();
  opened(now=Date.now()){this.openedAt=now;this.lastUpsertAt=0;this.lastExternalAt=0;this.sends=0;this.failures=0;this.lastProbeAt=0;this.lastProbeOk=null;}
  received(external:boolean,now=Date.now()){this.lastUpsertAt=now;if(external){this.lastExternalAt=now;this.sends=0;}}
  sent(){this.sends++;}
  begin(){const id=Symbol();this.pending.set(id,Date.now());return ()=>this.pending.delete(id);}
  probe(ok:boolean,now=Date.now()){this.lastProbeAt=now;this.lastProbeOk=ok;this.failures=ok?0:this.failures+1;}
  suspect(now=Date.now()){return !!this.openedAt&&now-Math.max(this.openedAt,this.lastExternalAt)>=20*60_000&&this.sends>=2;}
  shouldRecover(allowSilent:boolean,now=Date.now()){return now-this.lastRecoveryAt>=30*60_000&&(this.failures>=2||(allowSilent&&this.suspect(now)));}
  recovery(reason:string,now=Date.now()){this.lastRecoveryAt=now;this.recoveryReason=reason;this.recoveries++;}
  snapshot(now=Date.now()){let oldest=now;for(const started of this.pending.values())oldest=Math.min(oldest,started);return {openedAt:this.openedAt,lastUpsertAt:this.lastUpsertAt,lastExternalAt:this.lastExternalAt,sends:this.sends,lastProbeAt:this.lastProbeAt,lastProbeOk:this.lastProbeOk,probeFailures:this.failures,suspect:this.suspect(now),pending:this.pending.size,oldestPendingMs:now-oldest,lastRecoveryAt:this.lastRecoveryAt,recoveryReason:this.recoveryReason,recoveries:this.recoveries};}
}
