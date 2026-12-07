/** Explicit resource transitions. No implicit turn scheduling or recursive procs.
 * Coefficients are supplied by the recorded-rank catalogue caller.
 * The state is immutable, isolated by owned unit ID, and never persisted to a build.
 */
export type ElationResources={energy:number;banger:number;accumulatedEnergy:number;wishpower:number;fervor:number;mmr:number};
export type ResourceUnit={id:string;characterId:string;resources:ElationResources};
export type ResourceEvent=
 |{kind:'evanesciaEnergy';unitId:string;amount:number;maxEnergy:number;threshold:number;exchangeCap:number}
 |{kind:'evanesciaBanger';unitId:string;amount:number;maxEnergy:number;threshold:number;exchangeCap:number}
 |{kind:'waveflairAttack';unitId:string;amount:number;cap:number;threshold:number;fixedPunchline:number}
 |{kind:'ahaWishpower';unitId:string;amount:number;cap:number;threshold:number}
 |{kind:'silverWolfPunchline';unitId:string;amount:number;cap:number;threshold:number};
export type ResourceSignal={unitId:string;kind:'masterFoxReady'|'fervorReady'|'ultimateReady';fixedPunchline?:number};
export const EMPTY_RESOURCES:ElationResources={energy:0,banger:0,accumulatedEnergy:0,wishpower:0,fervor:0,mmr:0};
const valid=(n:number)=>Number.isFinite(n)&&n>=0&&n<=100000;
export function transitionResources(units:readonly ResourceUnit[],event:ResourceEvent):{units:ResourceUnit[];signals:ResourceSignal[];warning?:string}{
 const matches=units.filter(u=>u.id===event.unitId);
 const unit=matches.length===1?matches[0]:undefined;
 const unchanged=()=>units.map(u=>({...u,resources:{...u.resources}}));
 const expected=event.kind.startsWith('evanescia')?'1505':event.kind==='waveflairAttack'?'1513':event.kind==='ahaWishpower'?'1511':'1506';
 if(!unit||unit.characterId!==expected||!Object.values(unit.resources).every(valid)||!valid(event.amount)||!valid(event.threshold)||event.threshold<=0)return {units:unchanged(),signals:[],warning:'Invalid or mismatched resource event.'};
 const r={...unit.resources},signals:ResourceSignal[]=[];
 const signal=(kind:ResourceSignal['kind'],fixedPunchline?:number)=>signals.push({unitId:unit.id,kind,...(fixedPunchline===undefined?{}:{fixedPunchline})});
 switch(event.kind){
  case 'evanesciaEnergy':
  case 'evanesciaBanger':{
   if(!valid(event.maxEnergy)||!valid(event.exchangeCap))return {units:unchanged(),signals:[],warning:'Invalid energy caps.'};
   const energyGain=event.kind==='evanesciaEnergy'?event.amount:Math.min(event.amount,event.exchangeCap);
   const bangerGain=event.kind==='evanesciaBanger'?event.amount:Math.min(event.amount,event.exchangeCap);
   r.energy=Math.min(event.maxEnergy,r.energy+energyGain);
   r.banger=Math.min(100000,r.banger+bangerGain);
   r.accumulatedEnergy+=Math.min(event.threshold,energyGain);
   if(r.accumulatedEnergy>=event.threshold){r.accumulatedEnergy-=event.threshold;signal('masterFoxReady');}
   break;
  }
  case 'waveflairAttack':
   if(!valid(event.cap)||event.cap<event.threshold||!valid(event.fixedPunchline))return {units:unchanged(),signals:[],warning:'Invalid Fervor bounds.'};
   r.fervor=Math.min(event.cap,r.fervor+event.amount);
   if(unit.resources.fervor<event.threshold&&r.fervor>=event.threshold)signal('fervorReady',event.fixedPunchline);
   break;
  case 'ahaWishpower':
  case 'silverWolfPunchline':{
   if(!valid(event.cap)||event.cap<event.threshold)return {units:unchanged(),signals:[],warning:'Invalid resource bounds.'};
   const key=event.kind==='ahaWishpower'?'wishpower':'mmr';
   r[key]=Math.min(event.cap,r[key]+event.amount);
   if(unit.resources[key]<event.threshold&&r[key]>=event.threshold)signal('ultimateReady');
   break;
  }
 }
 return {units:units.map(u=>({...u,resources:u.id===unit.id?r:{...u.resources}})),signals};
}
