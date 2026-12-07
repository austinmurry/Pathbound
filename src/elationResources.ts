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

/** One explicit event boundary, not a rotation scheduler. Resource gains and
 * triggered actions are separated so action damage cannot recursively fire itself. */
export type ResourceActionRequest={unitId:string;mechanicId:'evanesciaFox'|'waveflairFervor'|'ahaUltimate';energyAccumulated?:number;fervor?:number;fixedPunchline?:number;certifiedBangerPoints:number};
export type ResourceBoundaryResult={units:ResourceUnit[];signals:ResourceSignal[];actions:ResourceActionRequest[];warning?:string};
export function resolveResourceBoundary(units:readonly ResourceUnit[],event:ResourceEvent):ResourceBoundaryResult{
 const result=transitionResources(units,event);
 const actions:ResourceActionRequest[]=[];
 if(result.warning)return {...result,actions};
 for(const signal of result.signals){
  const unit=result.units.find(u=>u.id===signal.unitId);
  if(!unit)continue;
  if(signal.kind==='masterFoxReady')actions.push({unitId:unit.id,mechanicId:'evanesciaFox',energyAccumulated:event.threshold,certifiedBangerPoints:unit.resources.banger});
  if(signal.kind==='fervorReady')actions.push({unitId:unit.id,mechanicId:'waveflairFervor',fervor:unit.resources.fervor,fixedPunchline:signal.fixedPunchline,certifiedBangerPoints:unit.resources.banger});
  // Ultimate readiness is permission, not an automatic cast.
 }
 return {...result,actions};
}
export type ResourceControlState={godmode:boolean;enhancedBasics:number;waveflairEnhancedReady:boolean;ahaThresholdUsed:boolean};
export const EMPTY_CONTROL_STATE:ResourceControlState={godmode:false,enhancedBasics:0,waveflairEnhancedReady:false,ahaThresholdUsed:false};
export type ResourceControlEvent=
 |{kind:'waveflairTriggered';threshold:number}
 |{kind:'waveflairEnhancedUsed'}
 |{kind:'ahaTurnEnded'}
 |{kind:'ahaPunchlineCrossed';previous:number;current:number;threshold:number;gain:number;cap:number}
 |{kind:'ahaUltimateRequested';cost:number}
 |{kind:'silverWolfUltimateRequested';threshold:number}
 |{kind:'silverWolfEnhancedBasicFinished';limit:number};
export function controlResources(unit:ResourceUnit,state:ResourceControlState,event:ResourceControlEvent):{unit:ResourceUnit;state:ResourceControlState;accepted:boolean;warning?:string}{
 const out={...unit,resources:{...unit.resources}},next={...state};
 const reject=(warning:string)=>({unit:{...unit,resources:{...unit.resources}},state:{...state},accepted:false,warning});
 if(!Object.values(unit.resources).every(valid)||!Number.isInteger(state.enhancedBasics)||state.enhancedBasics<0)return reject('Invalid resource state.');
 const expected=event.kind.startsWith('waveflair')?'1513':event.kind.startsWith('aha')?'1511':'1506';
 if(unit.characterId!==expected)return reject('Resource control belongs to another character.');
 switch(event.kind){
  case 'waveflairTriggered':
   if(!valid(event.threshold)||event.threshold<=0||out.resources.fervor<event.threshold||next.waveflairEnhancedReady)return reject('Fervor trigger is not eligible.');
   // Talent does not state consumption at the regular trigger. Preserve Fervor until enhanced use.
   next.waveflairEnhancedReady=true;break;
  case 'waveflairEnhancedUsed':
   if(!next.waveflairEnhancedReady)return reject('Enhanced Elation Skill is not ready.');
   out.resources.fervor=0;next.waveflairEnhancedReady=false;break;
  case 'ahaTurnEnded':next.ahaThresholdUsed=false;break;
  case 'ahaPunchlineCrossed':
   if(![event.previous,event.current,event.threshold,event.gain,event.cap].every(valid)||event.threshold<=0||event.previous>=event.threshold||event.current<event.threshold||next.ahaThresholdUsed)return reject('No eligible first threshold crossing.');
   out.resources.wishpower=Math.min(event.cap,out.resources.wishpower+event.gain);next.ahaThresholdUsed=true;break;
  case 'ahaUltimateRequested':
   if(!valid(event.cost)||event.cost<=0||out.resources.wishpower<event.cost)return reject('Insufficient Wishpower.');
   out.resources.wishpower-=event.cost;break;
  case 'silverWolfUltimateRequested':
   if(next.godmode||!valid(event.threshold)||event.threshold<=0||out.resources.mmr<event.threshold)return reject('Godmode is active or MMR is insufficient.');
   next.godmode=true;next.enhancedBasics=0;break;
  case 'silverWolfEnhancedBasicFinished':
   if(!next.godmode||!Number.isInteger(event.limit)||event.limit<1||event.limit>100)return reject('Enhanced Basic completion is not eligible.');
   next.enhancedBasics++;
   if(next.enhancedBasics>=event.limit){next.godmode=false;next.enhancedBasics=0;out.resources.mmr=0;}
   break;
 }
 return {unit:out,state:next,accepted:true};
}
