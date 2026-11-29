// Personal XP; independent of Card Battle.
export const xpNeeded = (level: number) => Math.round(100 * Math.max(1, level) ** 1.325);
export function xpFloor(level: number) { let total=0; for(let i=1;i<Math.min(10000,level);i++) total+=xpNeeded(i); return total; }
export function levelForXp(xp: number) { let level=1, remaining=Math.max(0,xp); while(level<10000 && remaining>=xpNeeded(level)){remaining-=xpNeeded(level++);} return level; }
export function migrateXp(p: {xp:number;level:number;xpVersion?:number}) { if(p.xpVersion===2)return; const old=Math.max(1,Math.min(10000,Math.floor(Math.sqrt(Math.max(0,p.xp)/25)))); const level=Math.max(old,Math.min(10000,p.level||1)); const floor=old===1?0:25*old*old; const ratio=Math.max(0,Math.min(.999,(p.xp-floor)/(25*(old+1)**2-floor))); p.xp=xpFloor(level)+Math.floor(ratio*xpNeeded(level)); p.level=level;p.xpVersion=2; }
export const rankForLevel=(level:number)=>['Rookie','Adventurer','Warrior','Elite','Veteran','Master','Grandmaster','Mythic','Legendary','Ascendant','Sovereign'][Math.min(10,Math.max(0,Math.floor(level/10)))];
