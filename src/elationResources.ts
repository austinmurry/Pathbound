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
   if(!valid(event.maxEnergy)||event.maxEnergy<=0||!valid(event.exchangeCap)||r.accumulatedEnergy>=event.threshold)return {units:unchanged(),signals:[],warning:'Invalid energy caps or unresolved starting threshold.'};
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
export type ResourceActionRequest={unitId:string;mechanicId:'evanesciaFox'|'waveflairFervor'|'ahaUltimate'|'yaoGreatBoon'|'pearlNextAttack'|'sw999PaidLoot'|'sw999WaveTurn';triggerId?:string;transactionId?:string;packet?:import('./combatAdapter').ActionPacket;enemyId?:string;energyAccumulated?:number;fervor?:number;fixedPunchline?:number;certifiedBangerPoints:number};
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

/** Explicit shared ledger. No inferred baseline duration or automatic Aha turn. */
export type BangerGrant={points:number;remainingTurns:number|null};
/** Explicit caller-provided bounce checkpoints; the catalogue does not expose their positions. */
export type SilverWolfBasicProgress={bounceTotal:number;nextBounce:number;lootAfter:readonly number[];lootResolved:number;waveId:string;waveIds:string[];enemyIds:readonly string[];interrupted:boolean;finalEmitted:boolean};
export type TeamResourceUnit=ResourceUnit & {control:ResourceControlState;bangerGrants:BangerGrant[];silverWolfLifecycle?:{usedIds:string[];pendingBasic?:string;chance:number;freeRemaining?:number;freeAttemptIds?:string[];progress?:SilverWolfBasicProgress}};
export type SkillPointLedger={balance:number;cap:number;thrill:Record<string,number>;transactions:Record<string,{unitId:string;spent:number;thrillSpent:number;gained:number;
 /** Explicit replay records eligibility at payment. Undefined is legacy history. */
 paidLoot?:{ownerId:string;expired:number}|null}>;lootCredits?:Record<string,{transactionId:string;unitId:string}>;lootChance?:Record<string,number>};
export type SecondaryQueueEntry={id:string;ordinal:number;step:number;action:ResourceActionRequest};
export type SecondaryQueueState={nextOrdinal:number;pending:SecondaryQueueEntry[];executedIds:string[];closedInstantIds?:string[];originIds?:string[];turnHistory?:{id:string;unitId:string;kind:'normal'|'extra';closed:boolean}[];attacks?:{id:string;unitId:string;enemyIds:string[];spent:number;completed:boolean}[];pearlCharges?:{sourceId:string;recipientId:string;coefficient:number;level:number}[]};
export type TeamResourceState={punchline:number;secondaryQueue?:SecondaryQueueState;skillPoints?:SkillPointLedger;lastTurnStarts?:Record<string,string>;seenTurnStarts?:Record<string,string[]>;units:TeamResourceUnit[];ascended?:{rank:1|2;ahaUnitId:string;remainingTurns?:number;evanesciaProgress:Record<string,number>;evanesciaReady:Record<string,boolean>;overflowEnergy?:Record<string,number>;instant?:{id:string;consumed:number};closedInstants?:string[];pearlTurns?:Record<string,{id:string;banger:number;punchline:number}>;closedPearlTurns?:string[]}};
export type AscendedResourceContext={rank:1|2;ahaUnitId:string;params:Readonly<Record<string,readonly number[]>>;waveflairTraceUnits?:readonly string[];completeRoster?:boolean;elationUnitIds?:readonly string[]};
/** Bliss and Party Trick are aliases of the existing balances while ascended, never additive pools. */
export function readAscendedBalances(state:TeamResourceState){return state.ascended?{bliss:state.punchline,partyTrick:Object.fromEntries(state.units.map(u=>[u.id,u.resources.banger])),highestPartyTrick:Math.max(0,...state.units.map(u=>u.resources.banger))}:null;}
export type ResourceTalent={characterId:string;params:readonly number[]};
export type TeamResourceEvent=
 |{kind:'skillPointChange';unitId:string;eventId:string;spend:number;gain:number;useThrill?:boolean}
 |{kind:'sparxieThrillGrant';unitId:string;eventId:string;amount:number}
 |{kind:'waveflairActionGain';unitId:string;amount:number;fervor:number}
 |{kind:'punchlineGain';unitId:string;amount:number}
 |{kind:'punchlineSpend';amount:number}
 |{kind:'fixedPunchlineAction';points:number}
 |{kind:'bangerGrant';unitId:string;amount:number;duration:number|null;maxEnergy?:number}
 |{kind:'evanesciaEnergyGain';unitId:string;amount:number;duration:number;maxEnergy:number}
 |{kind:'turnStarted';unitId:string;turnId?:string}
 |{kind:'ahaUltimateActivated';unitId:string;params:readonly number[]}
 |{kind:'turnEnded';unitId:string}
 |{kind:'attack';unitId:string}
 |{kind:'ahaActionCompleted';unitId:string}
 |{kind:'silverWolfTraceMMR';unitId:string;amount:number}
 |{kind:'silverWolfElationMMR';unitId:string;amount:number}
 |{kind:'silverWolfGodmodeEnter'|'silverWolfBasicComplete';unitId:string;actionId:string}
 |{kind:'silverWolfBasicStart';unitId:string;actionId:string;freeCount?:number;progress?:SilverWolfBasicProgress}
 |{kind:'ascendedStraightFire';unitId:string}
 |{kind:'ascendedYaoUltimate';unitId:string;maxEnergy:number}
 |{kind:'ascendedEvanesciaUltimate';unitId:string;maxEnergy?:number}
 |{kind:'ascendedInstantStart';unitId:string;instantId:string;consumed:number}
 |{kind:'ascendedInstantRefund';unitId:string;instantId:string}
 |{kind:'ascendedPearlTurnStart';unitId:string;turnId:string;bangerGained:number;punchlineGained:number}
 |{kind:'ascendedPearlTurnEnd';unitId:string;turnId:string};
export type TeamResourceResult={state:TeamResourceState;facesTransition?:{kind:'activated'|'refreshed'|'expired';unitId:string;remainingTurns:number;actionAdvance?:number};actions:ResourceActionRequest[];signals:ResourceSignal[];buffs:{unitId:string;stat:'CRIT DMG';value:number;turns:number}[];warnings:string[]};
export function advanceTeamResources(input:TeamResourceState,event:TeamResourceEvent,talents:Readonly<Record<string,ResourceTalent>>,ascended?:AscendedResourceContext):TeamResourceResult{
 const state:TeamResourceState={...(input.ascended?{ascended:{...input.ascended,evanesciaProgress:{...input.ascended.evanesciaProgress},evanesciaReady:{...input.ascended.evanesciaReady},overflowEnergy:{...input.ascended.overflowEnergy},instant:input.ascended.instant?{...input.ascended.instant}:undefined,closedInstants:[...(input.ascended.closedInstants??[])],pearlTurns:{...input.ascended.pearlTurns},closedPearlTurns:[...(input.ascended.closedPearlTurns??[])]}}:{}),...(input.lastTurnStarts?{lastTurnStarts:{...input.lastTurnStarts}}:{}),...(input.seenTurnStarts?{seenTurnStarts:Object.fromEntries(Object.entries(input.seenTurnStarts).map(([id,ids])=>[id,[...ids]]))}:{}),...(input.skillPoints?{skillPoints:{...input.skillPoints,thrill:{...input.skillPoints.thrill},transactions:{...input.skillPoints.transactions},...(input.skillPoints.lootCredits?{lootCredits:{...input.skillPoints.lootCredits}}:{}),...(input.skillPoints.lootChance?{lootChance:{...input.skillPoints.lootChance}}:{})}}:{}),...(input.secondaryQueue?{secondaryQueue:{nextOrdinal:input.secondaryQueue.nextOrdinal,pending:input.secondaryQueue.pending.map(e=>({...e,action:{...e.action}})),executedIds:[...input.secondaryQueue.executedIds],...(input.secondaryQueue.turnHistory?{turnHistory:input.secondaryQueue.turnHistory.map(t=>({...t}))}:{}),...(input.secondaryQueue.originIds?{originIds:[...input.secondaryQueue.originIds]}:{}),...(input.secondaryQueue.closedInstantIds?{closedInstantIds:[...input.secondaryQueue.closedInstantIds]}:{}),...(input.secondaryQueue.attacks?{attacks:input.secondaryQueue.attacks.map(a=>({...a,enemyIds:[...a.enemyIds]}))}:{}),...(input.secondaryQueue.pearlCharges?{pearlCharges:input.secondaryQueue.pearlCharges.map(c=>({...c}))}:{})}}:{}),punchline:input.punchline,units:input.units.map(u=>({...u,resources:{...u.resources},control:{...u.control},bangerGrants:u.bangerGrants.map(g=>({...g})),...(u.silverWolfLifecycle?{silverWolfLifecycle:{...u.silverWolfLifecycle,usedIds:[...u.silverWolfLifecycle.usedIds],...(u.silverWolfLifecycle.freeAttemptIds?{freeAttemptIds:[...u.silverWolfLifecycle.freeAttemptIds]}:{})}}:{})}))};
 const result:TeamResourceResult={state,actions:[],signals:[],buffs:[],warnings:[]};
 const warn=(message:string)=>{result.warnings.push(message);return result;};
 if(!valid(state.punchline)||new Set(state.units.map(u=>u.id)).size!==state.units.length||state.units.some(u=>!Object.values(u.resources).every(valid)||u.bangerGrants.some(g=>!valid(g.points)||(g.remainingTurns!==null&&(!Number.isInteger(g.remainingTurns)||g.remainingTurns<1)))||Math.abs(u.bangerGrants.reduce((n,g)=>n+g.points,0)-u.resources.banger)>1e-6))return warn('Invalid team resource ledger or untracked starting Banger.');
 if(state.ascended&&(!ascended||ascended.rank!==state.ascended.rank||ascended.ahaUnitId!==state.ascended.ahaUnitId||!state.units.some(u=>u.id===ascended.ahaUnitId&&u.characterId==='1511')))return warn('Active Ascended Path requires matching Aha context.');
 if(state.ascended?.remainingTurns!==undefined&&(!Number.isInteger(state.ascended.remainingTurns)||state.ascended.remainingTurns<1||state.ascended.remainingTurns>100))return warn('Invalid Faces of Elation duration.');
 const sp=state.skillPoints;
 const integer=(n:number)=>Number.isInteger(n)&&n>=0&&n<=100000;
 if(sp&&(!integer(sp.balance)||!integer(sp.cap)||sp.cap<1||sp.balance>sp.cap||Object.entries(sp.thrill).some(([id,n])=>!integer(n)||!state.units.some(u=>u.id===id&&u.characterId==='1501'))))return warn('Invalid shared Skill Point ledger.');
 if(sp){
  const used=new Map<string,number>();
  const own=(o:object,key:string)=>Object.prototype.hasOwnProperty.call(o,key);
  for(const [id,tx] of Object.entries(sp.transactions)){
   if(!id.trim()||!tx||![tx.spent,tx.thrillSpent,tx.gained].every(integer)||tx.spent>sp.cap||tx.spent+tx.thrillSpent>100000||tx.gained>sp.cap||!state.units.some(u=>u.id===tx.unitId&&(!tx.thrillSpent||u.characterId==='1501')))return warn('Invalid shared SP transaction history.');
   if(tx.paidLoot!=null){
    const {ownerId,expired}=tx.paidLoot;
    if(!integer(expired)||expired>tx.spent+tx.thrillSpent||!state.units.some(u=>u.id===ownerId&&u.characterId==='1506'))return warn('Invalid paid Loot expiration history.');
    used.set(id,expired);
   }
  }
  const freeIds=new Set<string>();
  for(const u of state.units)for(const id of u.silverWolfLifecycle?.freeAttemptIds??[]){
   if(u.characterId!=='1506'||typeof id!=='string'||!id.trim()||freeIds.has(id)||own(sp.lootCredits??{},id))return warn('Invalid or duplicate free Loot receipt.');
   freeIds.add(id);
  }
  for(const [id,credit] of Object.entries(sp.lootCredits??{})){
   if(!id.trim()||!credit||!own(sp.transactions,credit.transactionId)||!state.units.some(u=>u.id===credit.unitId&&u.characterId==='1506'))return warn('Invalid shared Loot credit history.');
   const tx=sp.transactions[credit.transactionId],count=(used.get(credit.transactionId)??0)+1;
   if(tx.paidLoot===null||tx.paidLoot&&tx.paidLoot.ownerId!==credit.unitId||count>tx.spent+tx.thrillSpent)return warn('Shared Loot credit history exceeds paid expenditure.');
   used.set(credit.transactionId,count);
  }
  if(Object.entries(sp.lootChance??{}).some(([id,chance])=>!Number.isFinite(chance)||chance<0||chance>1||!state.units.some(u=>u.id===id&&u.characterId==='1506')))return warn('Invalid shared Loot chance history.');
 }
 const ap=(id:string)=>state.ascended?ascended?.params[id]:undefined;
 const beforeBanger=Object.fromEntries(state.units.map(u=>[u.id,u.resources.banger]));
 const unit='unitId' in event?state.units.find(u=>u.id===event.unitId):undefined;
 if('unitId' in event&&!unit)return warn('Unknown owned unit.');
 const params=(u:TeamResourceUnit)=>talents[u.id]?.characterId===u.characterId?talents[u.id].params:undefined;
 const update=(u:TeamResourceUnit,e:ResourceEvent)=>{
  const boundary=resolveResourceBoundary([u],e);
  if(boundary.warning){result.warnings.push(boundary.warning);return;}
  if(state.ascended&&(e.kind==='evanesciaEnergy'||e.kind==='evanesciaBanger')){
   const p=ap('1505'),overflow=Math.max(0,u.resources.energy+(e.kind==='evanesciaEnergy'?e.amount:Math.min(e.amount,e.exchangeCap))-e.maxEnergy);
   if(p&&valid(p[2])){const ledger=state.ascended.overflowEnergy!;ledger[u.id]=Math.min(p[2],(ledger[u.id]??0)+overflow);}
   else if(overflow>0)result.warnings.push('Ascended overflow Energy cap unavailable.');
  }
  u.resources={...boundary.units[0].resources};
  for(const signal of boundary.signals){
   if(signal.kind==='fervorReady'){
    const c=controlResources(u,u.control,{kind:'waveflairTriggered',threshold:e.threshold});
    if(!c.accepted)continue;
    u.control=c.state;
   }
   result.signals.push(signal);
   result.actions.push(...boundary.actions.filter(a=>a.unitId===signal.unitId));
  }
 };
 const gain=(source:TeamResourceUnit,amount:number)=>{
  if(amount===0)return;
  if(!valid(amount)||state.punchline+amount>100000){result.warnings.push('Invalid Punchline gain.');return;}
  const previous=state.punchline;state.punchline+=amount;
  if(source.characterId==='1506'&&amount>0){
   const p=params(source);
   if(p&&[p[0],p[1]].every(valid))update(source,{kind:'silverWolfPunchline',unitId:source.id,amount,cap:p[0]+(ap('1506')?.[0]??p[1]),threshold:p[0]});
   else result.warnings.push('Silver Wolf Talent unavailable.');
  }
  for(const aha of state.units.filter(u=>u.characterId==='1511')){
   const p=params(aha);
   if(!p||![p[1],p[2],p[7],p[8],p[9],p[10]].every(valid)){result.warnings.push('Aha Talent unavailable.');continue;}
   if(previous>=p[1]||state.punchline<p[1]||aha.control.ahaThresholdUsed)continue;
   const before=aha.resources.wishpower;
   const c=controlResources(aha,aha.control,{kind:'ahaPunchlineCrossed',previous,current:state.punchline,threshold:p[1],gain:p[2],cap:p[7]+p[10]});
   if(c.accepted){aha.resources=c.unit.resources;aha.control=c.state;result.buffs.push({unitId:aha.id,stat:'CRIT DMG',value:p[8]*100,turns:p[9]});if(before<p[7]&&aha.resources.wishpower>=p[7])result.signals.push({unitId:aha.id,kind:'ultimateReady'});}
  }
 };
 switch(event.kind){
  case 'skillPointChange':{
   const e=event,u=unit!;
   if(!sp||!e.eventId.trim()||Object.prototype.hasOwnProperty.call(sp.transactions,e.eventId)||!integer(e.spend)||!integer(e.gain)||e.useThrill&&u.characterId!=='1501')return warn('Invalid or duplicate Skill Point transaction.');
   const thrillSpent=e.useThrill?Math.min(sp.thrill[u.id]??0,e.spend):0;
   const spent=e.spend-thrillSpent;
   if(spent>sp.balance)return warn('Insufficient shared Skill Points.');
   const gained=Math.min(e.gain,sp.cap-(sp.balance-spent));
   sp.balance+=gained-spent;
   if(thrillSpent)sp.thrill[u.id]-=thrillSpent;
   sp.transactions={...sp.transactions,[e.eventId]:{unitId:u.id,spent,thrillSpent,gained}};
   break;
  }
  case 'sparxieThrillGrant':{
   const e=event,u=unit!;
   if(!sp||u.characterId!=='1501'||!e.eventId.trim()||Object.prototype.hasOwnProperty.call(sp.transactions,e.eventId)||!integer(e.amount)||!integer((sp.thrill[u.id]??0)+e.amount))return warn('Invalid or duplicate Thrill grant.');
   sp.thrill[u.id]=(sp.thrill[u.id]??0)+e.amount;
   sp.transactions={...sp.transactions,[e.eventId]:{unitId:u.id,spent:0,thrillSpent:0,gained:0}};
   break;
  }
  case 'waveflairActionGain':{
   const u=unit!,p=params(u);
   if(u.characterId!=='1513'||!p||![p[0],p[3],p[4],event.amount,event.fervor].every(valid)||p[0]<=0||p[3]<p[0]||state.punchline+event.amount>100000)return warn('Invalid Waveflair action rewards or Talent.');
   gain(u,event.amount);
   update(u,{kind:'waveflairAttack',unitId:u.id,amount:event.fervor,cap:p[3],threshold:p[0],fixedPunchline:p[4]});
   break;
  }
  case 'punchlineGain':gain(unit!,event.amount);break;
  case 'punchlineSpend':
   if(!valid(event.amount)||event.amount>state.punchline)return warn('Insufficient Punchline or invalid spend.');
   state.punchline-=event.amount;break;
  case 'fixedPunchlineAction':
   if(!valid(event.points))return warn('Invalid fixed Punchline.');
   break; // Explicit fixed-point action does not consume or add ledger points.
  case 'ahaUltimateActivated':{
   const u=unit!,p=event.params,t=params(u);
   if(u.characterId!=='1511'||!ascended||ascended.ahaUnitId!==u.id||![1,2].includes(ascended.rank)||!t||!valid(t[7])||t[7]<=0||!valid(p[0])||p[0]!==t[7]||!valid(p[4])||p[4]>1||!Number.isInteger(p[5])||p[5]<1||p[5]>100||!ascended.params['1511']?.length)return warn('Recorded Aha Ultimate, Talent and Ascended context required.');
   const cast=controlResources(u,u.control,{kind:'ahaUltimateRequested',cost:t[7]});
   if(!cast.accepted)return warn(cast.warning??'Aha Ultimate unavailable.');
   u.resources=cast.unit.resources;u.control=cast.state;
   const refreshed=!!state.ascended;
   state.ascended=state.ascended?{...state.ascended,remainingTurns:p[5]}:{rank:ascended.rank,ahaUnitId:u.id,remainingTurns:p[5],evanesciaProgress:{},evanesciaReady:{},overflowEnergy:{},closedInstants:[],pearlTurns:{},closedPearlTurns:[]};
   result.facesTransition={kind:refreshed?'refreshed':'activated',unitId:u.id,remainingTurns:p[5],actionAdvance:p[4]*100};break;
  }
  case 'turnStarted':{
   const a=state.ascended;
   if(event.turnId!==undefined&&(!event.turnId.trim()||state.seenTurnStarts?.[unit!.id]?.includes(event.turnId)))return warn('Invalid or duplicate turn-start identity.');
   const record=()=>{if(event.turnId!==undefined){(state.lastTurnStarts??={})[unit!.id]=event.turnId;((state.seenTurnStarts??={})[unit!.id]??=[]).push(event.turnId);}};
   if(!a||unit!.id!==a.ahaUnitId||a.remainingTurns===undefined){record();break;}
   if(a.remainingTurns>1){a.remainingTurns--;record();break;}
   // No silent loss of in-flight refunds or extra-turn obligations.
   if(a.instant||Object.keys(a.pearlTurns??{}).length)return warn('Resolve open Instant or Pearl extra turn before Faces expires.');
   // Provisional normal-cap restoration: clamp only enhanced overflow, keep
   // underlying shared Punchline and ordinary Banger grant provenance.
   for(const u of state.units){
    const t=params(u);
    if(u.characterId==='1503'&&(!t||!valid(t[2])))return warn('Pearl Talent required to restore normal resource cap.');
    if(u.characterId==='1506'&&(!t||![t[0],t[1]].every(valid)))return warn('Silver Wolf Talent required to restore normal MMR cap.');
   }
   for(const u of state.units){
    const t=params(u);
    if(u.characterId==='1503'){
     let excess=Math.max(0,u.resources.banger-t![2]);
     for(let i=u.bangerGrants.length-1;i>=0&&excess>0;i--){const g=u.bangerGrants[i],removed=Math.min(excess,g.points);g.points-=removed;excess-=removed;}
     u.bangerGrants=u.bangerGrants.filter(g=>g.points>0);u.resources.banger=u.bangerGrants.reduce((sum,g)=>sum+g.points,0);
    }
    if(u.characterId==='1506')u.resources.mmr=Math.min(u.resources.mmr,t![0]+t![1]);
   }
   record();delete state.ascended;result.facesTransition={kind:'expired',unitId:unit!.id,remainingTurns:0};break;
  }
  case 'turnEnded':
   unit!.bangerGrants=unit!.bangerGrants.flatMap(g=>g.remainingTurns===null?[g]:g.remainingTurns>1?[{...g,remainingTurns:g.remainingTurns-1}]:[]);
   unit!.resources.banger=unit!.bangerGrants.reduce((n,g)=>n+g.points,0);
   if(unit!.characterId==='1511')unit!.control.ahaThresholdUsed=false;
   break;
  case 'evanesciaEnergyGain':{
   const u=unit!,p=params(u);
   if(u.characterId!=='1505'||!p||!valid(p[2])||p[2]<=0||!valid(event.amount)||!valid(event.maxEnergy)||event.maxEnergy<=0||!Number.isInteger(event.duration)||event.duration<1||event.duration>100)return warn('Energy gain parameters unavailable or invalid.');
   const before=u.resources.banger;
   update(u,{kind:'evanesciaEnergy',unitId:u.id,amount:event.amount,maxEnergy:event.maxEnergy,threshold:p[2],exchangeCap:100});
   const delta=u.resources.banger-before;
   if(delta>0)u.bangerGrants.push({points:delta,remainingTurns:event.duration});
   break;
  }
  case 'bangerGrant':{
   const u=unit!,p=params(u);
   if(!valid(event.amount)||(event.duration!==null&&(!Number.isInteger(event.duration)||event.duration<1||event.duration>100)))return warn('Invalid Banger grant or duration.');
   let amount=event.amount,duration=event.duration;
   if(u.characterId==='1503'){
    if(!p||!valid(p[2]))return warn('Pearl Banger cap unavailable.');
    amount=Math.min(amount,Math.max(0,(ap('1503')?.[0]??p[2])-u.resources.banger));duration=null;
   }
   if(u.characterId==='1513'&&duration!==null)duration+=1;
   if(u.resources.banger+amount>100000)return warn('Banger limit exceeded.');
   if(u.characterId==='1505'){
    if(!p||!valid(p[2])||p[2]<=0||u.resources.accumulatedEnergy>=p[2]||event.maxEnergy===undefined||!valid(event.maxEnergy)||event.maxEnergy<=0)return warn('Evanescia Talent or actual Max Energy unavailable.');
    update(u,{kind:'evanesciaBanger',unitId:u.id,amount,maxEnergy:event.maxEnergy,threshold:p[2],exchangeCap:100});
   }else u.resources.banger+=amount;
   if(amount>0)u.bangerGrants.push({points:amount,remainingTurns:duration});
   break;
  }
  case 'attack':
   for(const w of state.units.filter(u=>u.characterId==='1513'&&u.id!==unit!.id)){
    const p=params(w);if(!p||![p[0],p[3],p[4],p[5],p[6]].every(valid)||p[0]<=0||p[3]<p[0]){result.warnings.push('Waveflair Talent unavailable.');continue;}
    const elation=ascended?.elationUnitIds;
    const eligible=!!state.ascended&&ascended?.completeRoster===true&&ascended.waveflairTraceUnits?.includes(w.id)&&elation?.length===2&&elation.includes(w.id)&&elation.includes(state.ascended.ahaUnitId);
    const enhanced=eligible?ap('1513'):undefined;
    if(eligible&&(!enhanced||![enhanced[2],enhanced[3]].every(valid))){result.warnings.push('Ascended Waveflair coefficients unavailable.');continue;}
    update(w,{kind:'waveflairAttack',unitId:w.id,amount:p[6]+(enhanced?.[2]??0),cap:p[3],threshold:p[0],fixedPunchline:p[4]});
    gain(w,p[5]+(enhanced?.[3]??0));
   }
   break;
  case 'ascendedStraightFire':{
   const u=unit!,p=ap('1501');if(u.characterId!=='1501'||!p||![p[1],p[2],p[3]].every(valid)||p[1]<=0)return warn('Ascended Straight Fire unavailable.');
   gain(u,Math.min(p[3],Math.floor(u.resources.banger/p[1])*p[2]));break;
  }
  case 'ascendedYaoUltimate':{
   const u=unit!,p=ap('1502');if(u.characterId!=='1502'||!p||![p[1],p[3],event.maxEnergy].every(valid)||event.maxEnergy<=0||state.punchline+p[3]>100000)return warn('Ascended Yao Ultimate unavailable.');
   u.resources.energy=Math.min(event.maxEnergy,u.resources.energy+p[1]);gain(u,p[3]);break;
  }
  case 'ascendedEvanesciaUltimate':{
   if(unit!.characterId!=='1505'||!state.ascended)return warn('Ascended Evanescia Ultimate unavailable.');
   const overflow=state.ascended.overflowEnergy![unit!.id]??0;
   if(overflow>0&&(event.maxEnergy===undefined||!valid(event.maxEnergy)||event.maxEnergy<=0))return warn('Actual Max Energy required for overflow restoration.');
   // Completion boundary assumes the caller already spent Ultimate Energy.
   if(overflow>0){unit!.resources.energy=Math.min(event.maxEnergy!,unit!.resources.energy+overflow);state.ascended.overflowEnergy![unit!.id]=0;}
   state.ascended.evanesciaReady[unit!.id]=false;break;
  }
  case 'ascendedInstantStart':{
   const a=state.ascended;
   if(!a||unit!.id!==a.ahaUnitId||!event.instantId||a.instant||a.closedInstants!.includes(event.instantId)||!valid(event.consumed)||event.consumed>state.punchline)return warn('Invalid or duplicate Ascended Instant start.');
   state.punchline-=event.consumed;a.instant={id:event.instantId,consumed:event.consumed};break;
  }
  case 'ascendedInstantRefund':{
   const a=state.ascended,p=ap('1511');
   if(!a||unit!.id!==a.ahaUnitId||!p||!valid(p[0])||p[0]>1||!a.instant||a.instant.id!==event.instantId||state.punchline+a.instant.consumed*p[0]>100000)return warn('No matching open Ascended Instant to refund.');
   const refund=a.instant.consumed*p[0];a.closedInstants!.push(event.instantId);delete a.instant;gain(unit!,refund);break;
  }
  case 'ascendedPearlTurnStart':{
   const a=state.ascended,u=unit!,p=ap('1503');
   if(!a||u.characterId!=='1503'||!p||!valid(p[0])||!event.turnId||a.pearlTurns![u.id]||a.closedPearlTurns!.includes(event.turnId)||!valid(event.bangerGained)||!valid(event.punchlineGained)||state.punchline+event.punchlineGained>100000)return warn('Invalid or duplicate Pearl extra-turn start.');
   const amount=Math.min(event.bangerGained,Math.max(0,p[0]-u.resources.banger));
   u.resources.banger+=amount;if(amount)u.bangerGrants.push({points:amount,remainingTurns:null});
   a.pearlTurns![u.id]={id:event.turnId,banger:amount,punchline:event.punchlineGained};gain(u,event.punchlineGained);break;
  }
  case 'ascendedPearlTurnEnd':{
   const a=state.ascended,u=unit!,p=ap('1503'),turn=a?.pearlTurns?.[u.id];
   if(!a||u.characterId!=='1503'||!p||![p[0],p[1],p[2]].every(valid)||p[1]>1||p[2]>1||!turn||turn.id!==event.turnId)return warn('No matching Pearl extra turn.');
   // Retention is a floor on remaining holdings, not a second full grant.
   const banger=Math.min(Math.max(0,p[0]-u.resources.banger),Math.max(0,turn.banger*p[1]-u.resources.banger));
   const bliss=Math.max(0,turn.punchline*p[2]-state.punchline);
   if(banger){u.resources.banger+=banger;u.bangerGrants.push({points:banger,remainingTurns:null});}
   gain(u,bliss);delete a.pearlTurns![u.id];a.closedPearlTurns!.push(event.turnId);break;
  }
  case 'silverWolfGodmodeEnter':
  case 'silverWolfBasicStart':
  case 'silverWolfBasicComplete':{
   const u=unit!,p=params(u);
   if(u.characterId!=='1506'||!p||!valid(p[0])||p[0]<=0||!Number.isInteger(p[4])||p[4]<1||p[4]>100||!event.actionId.trim())return warn('Silver Wolf lifecycle requires recorded Talent and action identity.');
   const history=u.silverWolfLifecycle??{usedIds:[],chance:sp?.lootChance?.[u.id]??1};
   if(!Number.isFinite(history.chance)||history.chance<0||history.chance>1||new Set(history.usedIds).size!==history.usedIds.length||history.pendingBasic&&!history.usedIds.includes(history.pendingBasic)||u.control.enhancedBasics>=p[4])return warn('Invalid Silver Wolf lifecycle history.');
   if(event.kind==='silverWolfGodmodeEnter'){
    if(history.pendingBasic||history.usedIds.includes(event.actionId))return warn('Duplicate or unfinished Silver Wolf action.');
    const next=controlResources(u,u.control,{kind:'silverWolfUltimateRequested',threshold:p[0]});
    if(!next.accepted)return warn(next.warning??'Godmode entry rejected.');
    u.control=next.state;u.resources=next.unit.resources;
    u.silverWolfLifecycle={usedIds:[...history.usedIds,event.actionId],chance:1,freeAttemptIds:history.freeAttemptIds};
    if(sp)sp.lootChance={...sp.lootChance,[u.id]:1};
   }else if(event.kind==='silverWolfBasicStart'){
    if(!u.control.godmode||history.pendingBasic||history.usedIds.includes(event.actionId))return warn('Enhanced Basic cannot start.');
    if(event.freeCount!==undefined&&(!Number.isInteger(event.freeCount)||event.freeCount<0||event.freeCount>100))return warn('Invalid Enhanced Basic Loot count.');
    u.silverWolfLifecycle={...history,usedIds:[...history.usedIds,event.actionId],pendingBasic:event.actionId,freeRemaining:event.freeCount??0,...(event.progress?{progress:{...event.progress,lootAfter:[...event.progress.lootAfter],waveIds:[...event.progress.waveIds],enemyIds:[...event.progress.enemyIds]}}:{})};
   }else{
    if(history.pendingBasic!==event.actionId||(history.freeRemaining??0)!==0||history.progress&&(!history.progress.finalEmitted||history.progress.interrupted||history.progress.nextBounce!==history.progress.bounceTotal))return warn('No matching Enhanced Basic with all Loot opportunities resolved.');
    const next=controlResources(u,u.control,{kind:'silverWolfEnhancedBasicFinished',limit:p[4]});
    if(!next.accepted)return warn(next.warning??'Enhanced Basic completion rejected.');
    u.control=next.state;u.resources=next.unit.resources;
    u.silverWolfLifecycle={usedIds:[...history.usedIds],chance:sp?.lootChance?.[u.id]??history.chance,freeAttemptIds:history.freeAttemptIds};
   }
   break;
  }
  case 'silverWolfTraceMMR':
  case 'silverWolfElationMMR':{
   const u=unit!,p=params(u);
   if(u.characterId!=='1506'||(event.kind==='silverWolfElationMMR'&&u.control.godmode)||!p||![p[0],p[1],event.amount].every(valid)||p[0]<=0)return warn('Regular Silver Wolf Elation Skill unavailable.');
   const overflow=state.ascended?ap('1506')?.[0]:p[1];
   if(overflow===undefined||!valid(overflow))return warn('Silver Wolf MMR overflow cap unavailable.');
   update(u,{kind:'silverWolfPunchline',unitId:u.id,amount:event.amount,cap:p[0]+overflow,threshold:p[0]});break;
  }
  case 'ahaActionCompleted':{
   const u=unit!,p=params(u);if(u.characterId!=='1511'||!p||![p[6],p[7],p[10]].every(valid))return warn('Aha action or Talent unavailable.');
   update(u,{kind:'ahaWishpower',unitId:u.id,amount:p[6],cap:p[7]+p[10],threshold:p[7]});break;
  }
 }
 if(state.ascended)for(const u of state.units){
  const gained=Math.max(0,u.resources.banger-beforeBanger[u.id]);if(gained===0)continue;
  if(u.characterId==='1505'){
   const p=ap('1505');if(!p||!valid(p[3])||p[3]<=0){result.warnings.push('Ascended Evanescia threshold unavailable.');continue;}
   const progress=(state.ascended.evanesciaProgress[u.id]??0)+gained;
   if(progress>=p[3])state.ascended.evanesciaReady[u.id]=true;
   state.ascended.evanesciaProgress[u.id]=progress%p[3];
  }
  if(u.characterId==='1506'){
   const p=ap('1506'),t=params(u);if(!p||!t||![p[0],p[1],t[0]].every(valid)||t[0]<=0){result.warnings.push('Ascended Silver Wolf MMR parameters unavailable.');continue;}
   update(u,{kind:'silverWolfPunchline',unitId:u.id,amount:gained*p[1],cap:t[0]+p[0],threshold:t[0]});
  }
 }
 return result;
}
