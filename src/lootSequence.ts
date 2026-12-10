/** Deterministic Silver Wolf Loot Box sequence. Random rolls and reward
 * outcomes are supplied explicitly; the catalogue does not give reward odds.
 * Damage totals are post-mitigation across all enemies, not one hit times N. */
export type LootReward='sword'|'egg'|'bean';
export type LootState={chance:number;skillPoints:number;punchline:number};
export type LootAttempt={roll:number;reward?:LootReward;totalDamage?:number;highestHpEnemyId?:string};
export type LootRow={index:number;chance:number;triggered:boolean;reward?:LootReward;coefficient?:number;trueDamage?:number;targetId?:string;skillPointsRecovered?:number;punchlineGained?:number};
export function evaluateLootSequence(input:{state:LootState;params:readonly number[];godmode:boolean;banger:boolean;enemyCount:number;skillPointCap:number;attempts:readonly LootAttempt[];resetChance?:boolean;prepaid?:boolean;guaranteed?:boolean;deriveSword?:boolean}){
 const state={...input.state},rows:LootRow[]=[],warnings:string[]=[];
 const {params:p}=input;
 const valid=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max;
 if(!valid(state.chance,0,1)||!Number.isInteger(state.skillPoints)||!Number.isInteger(input.skillPointCap)||!valid(state.skillPoints,0,input.skillPointCap)||!valid(state.punchline,0,100000)||!Number.isInteger(input.enemyCount)||!valid(input.enemyCount,1,5)||!valid(p[2],0,100)||!valid(p[3],0,1)||!valid(p[4],0,1)||!Number.isInteger(p[5])||!valid(p[5],0,100)||!Number.isInteger(p[6])||!valid(p[6],0,100)||input.attempts.length>100){warnings.push('Invalid Loot Box coefficients, state or event count.');return {state,rows,warnings};}
 if(input.resetChance){if(!input.godmode){warnings.push('Chance reset requires enhanced skill or Godmode entry.');return {state,rows,warnings};}state.chance=1;}
 for(const [index,attempt] of input.attempts.entries()){
  if(!input.prepaid&&state.skillPoints<1){warnings.push('Insufficient Skill Points at event '+(index+1));break;}
  if(!valid(attempt.roll,0,1)||attempt.roll===1){warnings.push('Roll must be in [0,1) at event '+(index+1));break;}
  const triggered=input.godmode&&(input.guaranteed===true||input.banger&&attempt.roll<state.chance);
  const row:LootRow={index,chance:input.guaranteed?1:state.chance,triggered};
  if(triggered){
   if(!attempt.reward||!['sword','egg','bean'].includes(attempt.reward)){warnings.push('Choose an explicit reward for successful event '+(index+1));break;}
   if(attempt.reward==='sword'&&!input.deriveSword&&(!valid(attempt.totalDamage??NaN,0,1e12)||!attempt.highestHpEnemyId)){warnings.push('Sword requires total post-mitigation damage and highest-HP enemy identity.');break;}
   if(attempt.reward==='bean'&&state.punchline+p[5]>100000){warnings.push('Punchline limit exceeded.');break;}
  }
  if(!input.prepaid)state.skillPoints--;
  if(triggered){
   if(!input.guaranteed)state.chance*=p[3];row.reward=attempt.reward;row.coefficient=p[2]*100/input.enemyCount;
   if(attempt.reward==='sword'&&!input.deriveSword){row.trueDamage=Math.round(attempt.totalDamage!*p[4]*100)/100;row.targetId=attempt.highestHpEnemyId;}
   if(attempt.reward==='egg'){row.skillPointsRecovered=Math.min(p[6],input.skillPointCap-state.skillPoints);state.skillPoints+=row.skillPointsRecovered;}
   if(attempt.reward==='bean'){row.punchlineGained=p[5];state.punchline+=p[5];}
  }
  rows.push(row);
 }
 return {state,rows,warnings};
}
/** Exact expected success count for N eligible paid attempts, no refunds or
 * resets changing attempt count. Each successful proc multiplies the chance. */
export function expectedLootProcs(attempts:number,chance:number,decay:number):number|null{
 if(!Number.isInteger(attempts)||attempts<0||attempts>100||![chance,decay].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 let distribution=[1];
 for(let i=0;i<attempts;i++){
  const next=Array(distribution.length+1).fill(0);
  for(let k=0;k<distribution.length;k++){const q=chance*decay**k;next[k]+=distribution[k]*(1-q);next[k+1]+=distribution[k]*q;}
  distribution=next;
 }
 return distribution.reduce((sum,v,k)=>sum+v*k,0);
}
