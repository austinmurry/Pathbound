/** Bridge the explicit resource ledger to the shared effect replay.
 * No automatic action scheduling; caller chooses order of resource and hit boundaries.
 */
import {advanceTeamResources,type TeamResourceState,type TeamResourceEvent,type ResourceTalent,type ResourceActionRequest,type ResourceSignal,type AscendedResourceContext,type SecondaryQueueEntry,type SecondaryQueueState} from './elationResources';
import {replayActionEffects,readActiveEffects,type ReplayStep,type ActiveEffect,type EffectDefinition,type InstantDamageGroup,type LootDamageGroup,type ActionPacket,validateActionPacket} from './combatAdapter';
import {evaluateLootSequence,type LootAttempt,type LootRow} from './lootSequence';
import {buildResourceAction} from './resourceActionBuilder';
import type {TeammateProfile} from './mechanicSequences';
import type {GameData} from './hsrStats';
export type RankedReplayContext={profiles:Readonly<Record<string,TeammateProfile>>;skills:GameData['character_skills'];instantResourceProfiles?:Readonly<Record<string,{maxEnergy:number;bangerDuration:number}>>;resolveSwordHp?:(prefix:readonly ReplayStep[],instants:readonly InstantDamageGroup[],loot:readonly LootDamageGroup[],candidate:LootDamageGroup)=>Readonly<Record<string,number>>|undefined;};
export type ResourceDispatchProfile={characterId:string;enemyId:string;maxEnergy?:number;bangerDuration?:number};
export type ResourceDispatchOptions={profiles:Readonly<Record<string,ResourceDispatchProfile>>;buildAction:(request:ResourceActionRequest,state:TeamResourceState)=>readonly import('./combatAdapter').ActionPacket[];maxActions?:number;priorActions?:number;queueMode?:'legacy'|'explicit'};
export type ResourceReplayStep=ReplayStep|{kind:'combatTurn';unitId:string;turnId:string;boundary:'start'|'end';turnKind?:'normal'|'extra'}|{kind:'expirePaidLoot';expectedId:string}|{kind:'dispatchSecondary';expectedId?:string;enemyIds?:readonly string[];randomTargets?:readonly string[]}|{kind:'attackCompleted';actionId:string;boonTargets?:Readonly<Record<string,readonly string[]>>;pearlTarget?:string}|{kind:'pearlNextAttack';attackId:string;unitId:string;enemyId:string}|{kind:'ahaInstant';instantId:string;ahaUnitId?:string;participants:readonly string[];consumed:number;enemyId:string;enemyCount:number;enemyIds?:readonly string[];randomTargets?:Readonly<Record<string,readonly string[]>>;inlineFox?:boolean}|{kind:'silverWolfUltimate';unitId:string;actionId:string}|{kind:'silverWolfBasicComplete';unitId:string;actionId:string}|{kind:'silverWolfBounce';unitId:string;actionId:string;start:number;targets:readonly string[]}|{kind:'silverWolfWaveInterrupt';unitId:string;actionId:string;waveId:string}|{kind:'silverWolfWaveResume';unitId:string;actionId:string;waveId:string;enemyIds:readonly string[]}|{kind:'silverWolfFinalHit';unitId:string;actionId:string}|{kind:'sparxieFarming';unitId:string;actionId:string;gift:'straightFire'|'unrealBanger';cost:number}|{kind:'rankedAction';unitId:string;mechanicId:string;enemyId:string;maxEnergy?:number;bangerDuration?:number;actionId?:string;swProgress?:{waveId:string;enemyIds:readonly string[];lootAfter:readonly number[]}}|{kind:'resource';event:TeamResourceEvent;originId?:string}|{kind:'loot';unitId:string;params:readonly number[];attempt:LootAttempt;enemyCount:number;skillPointCap:number;startingSkillPoints:number;startingChance:number;resetChance?:boolean;spEventId?:string;attemptId?:string;freeBasicId?:string;secondaryId?:string;damage?:{enemyIds:readonly string[];postHitHp?:Readonly<Record<string,number>>}};
// Reconcile reservations only at replay boundaries. During an action the
// resource state and FIFO are staged separately until publication.
function paidQueueMatches(initial:TeamResourceState,pending:readonly SecondaryQueueEntry[]){
 const sp=initial.skillPoints;
 const counts=new Map<string,number>();
 const reserve=(id:string|undefined,owner:string)=>{
  if(!id||!sp||!Object.prototype.hasOwnProperty.call(sp.transactions,id))return false;
  const tx=sp.transactions[id];
  if(!tx||tx.paidLoot===null||tx.paidLoot&&tx.paidLoot.ownerId!==owner)return false;
  const count=(counts.get(id)??0)+1;
  counts.set(id,count);
  return count+(tx.paidLoot?.expired??0)<=tx.spent+tx.thrillSpent;
 };
 for(const credit of Object.values(sp?.lootCredits??{})){
  if(!credit||!reserve(credit.transactionId,credit.unitId))return false;
 }
 for(const {action} of pending){
  if(action.mechanicId!=='sw999PaidLoot')continue;
  if(action.triggerId!==action.transactionId||action.certifiedBangerPoints<=0||
   !initial.units.some(u=>u.id===action.unitId&&u.characterId==='1506')||
   !reserve(action.transactionId,action.unitId))return false;
 }
 return Object.entries(sp?.transactions??{}).every(([id,tx])=>tx&&(!tx.paidLoot||
  (counts.get(id)??0)+tx.paidLoot.expired===tx.spent+tx.thrillSpent));
}

export function replayResourceEffects(initial:TeamResourceState,steps:readonly ResourceReplayStep[],talents:Readonly<Record<string,ResourceTalent>>,initialEffects:readonly ActiveEffect[]=[],dispatch?:ResourceDispatchOptions,ascended?:AscendedResourceContext,ranked?:RankedReplayContext){
 let state=initial;
 const timeline:ReplayStep[]=[],warnings:string[]=[],requests:SecondaryQueueEntry[]=[],signals:{step:number;signal:ResourceSignal}[]=[];
 const instants:{id:string;participants:string[];points:number;ascended:boolean;shareCoefficient:number;enemyCount:number;enemyId:string;ahaUnitId?:string}[]=[];
 const instantGroups:InstantDamageGroup[]=[];
 const lootGroups:LootDamageGroup[]=[];
 const facesTransitions:{step:number;transition:NonNullable<ReturnType<typeof advanceTeamResources>['facesTransition']>}[]=[];
 const lootRows:{step:number;unitId:string;row:LootRow;skillPoints:number;chance:number}[]=[];
 const lootStates:Record<string,{chance:number;skillPoints:number}>={};
 const lootResetPending=new Set<string>();
 const godmodeTransitions:{step:number;unitId:string;actionId:string;kind:'entered'|'basicCompleted'|'exited';enhancedBasics:number;actionAdvance?:number}[]=[];
 const waveTransitions:{step:number;unitId:string;actionId:string;waveId:string;kind:'interrupted'|'resumed';extraTurnRequested?:boolean;buffExtensionRequested?:boolean}[]=[];
 const actionSpRecords:{step:number;actionId:string;unitId:string;mechanicId:string;spent:number;thrillSpent:number;gained:number;attack:boolean;effectiveSpent:number}[]=[];
 const consumedLootCredits=new Map<string,number>();
 const lootAttemptIds=new Set<string>();
 for(const [id,tx] of Object.entries(initial.skillPoints?.transactions??{})){
  if(tx?.paidLoot)consumedLootCredits.set(id,tx.paidLoot.expired);
 }
 for(const [id,credit] of Object.entries(initial.skillPoints?.lootCredits??{})){
  if(!credit)continue;
  lootAttemptIds.add(id);consumedLootCredits.set(credit.transactionId,(consumedLootCredits.get(credit.transactionId)??0)+1);
 }
 for(const [id,chance] of Object.entries(initial.skillPoints?.lootChance??{}))lootStates[id]={chance,skillPoints:initial.skillPoints!.balance};
 type PearlCharge={sourceId:string;recipientId:string;coefficient:number;level:number};
 let pearlCharges:PearlCharge[]=initial.secondaryQueue?.pearlCharges?.map(c=>({...c}))??[];
 const turnHistory=initial.secondaryQueue?.turnHistory?.map(t=>({...t}))??[];
 const originIds=new Set(initial.secondaryQueue?.originIds??[]);
 const closedInstantIds=new Set(initial.secondaryQueue?.closedInstantIds??[]);
 const attackRecords=initial.secondaryQueue?.attacks?.map(a=>({...a,enemyIds:[...a.enemyIds]}))??[];
 const pearlAttacks=new Set<string>();
 const executed:SecondaryQueueEntry[]=[];
 const persistent=dispatch?.queueMode==='explicit'||initial.secondaryQueue!==undefined;
 const queue:SecondaryQueueState=initial.secondaryQueue?{nextOrdinal:initial.secondaryQueue.nextOrdinal,pending:initial.secondaryQueue.pending.map(e=>({...e,action:{...e.action}})),executedIds:[...initial.secondaryQueue.executedIds]}:{nextOrdinal:0,pending:[],executedIds:[]};
 const pending=queue.pending;
 const validId=(id:string)=>typeof id==='string'&&id.trim().length>0&&id.length<=256;
 const validRoster=(ids:readonly string[])=>ids.length>=1&&ids.length<=5&&ids.every(validId)&&new Set(ids).size===ids.length;
 const queueValid=Number.isSafeInteger(queue.nextOrdinal)&&queue.nextOrdinal>=0&&queue.pending.every((e,i)=>Number.isSafeInteger(e.ordinal)&&e.ordinal>=0&&e.ordinal<queue.nextOrdinal&&e.id==='secondary:'+e.ordinal&&(i===0||e.ordinal>queue.pending[i-1].ordinal)&&Number.isInteger(e.step)&&e.step>=0&&initial.units.some(u=>u.id===e.action.unitId)&&['evanesciaFox','waveflairFervor','ahaUltimate','yaoGreatBoon','pearlNextAttack','sw999PaidLoot','sw999WaveTurn'].includes(e.action.mechanicId)&&Number.isFinite(e.action.certifiedBangerPoints)&&e.action.certifiedBangerPoints>=0)&&new Set([...queue.executedIds,...pending.map(e=>e.id)]).size===queue.executedIds.length+pending.length&&queue.executedIds.every(id=>/^secondary:(0|[1-9][0-9]*)$/.test(id)&&Number(id.slice(10))<queue.nextOrdinal);
 const historyValid=queueValid&&paidQueueMatches(initial,pending)&&new Set(turnHistory.map(t=>t.id)).size===turnHistory.length&&turnHistory.every(t=>validId(t.id)&&initial.units.some(u=>u.id===t.unitId)&&['normal','extra'].includes(t.kind)&&typeof t.closed==='boolean')&&turnHistory.filter(t=>!t.closed).length<=1&&queue.nextOrdinal===queue.executedIds.length+pending.length&&queue.executedIds.every((id,i)=>id==='secondary:'+i)&&pending.every((e,i)=>e.ordinal===queue.executedIds.length+i)&&originIds.size===(initial.secondaryQueue?.originIds?.length??0)&&[...originIds].every(validId)&&closedInstantIds.size===(initial.secondaryQueue?.closedInstantIds?.length??0)&&[...closedInstantIds].every(validId)&&new Set(attackRecords.map(a=>a.id)).size===attackRecords.length&&attackRecords.every(a=>validId(a.id)&&initial.units.some(u=>u.id===a.unitId)&&validRoster(a.enemyIds)&&Number.isSafeInteger(a.spent)&&a.spent>=0&&typeof a.completed==='boolean')&&new Set(pearlCharges.map(c=>JSON.stringify([c.sourceId,c.recipientId]))).size===pearlCharges.length&&pearlCharges.every(c=>initial.units.some(u=>u.id===c.sourceId&&u.characterId==='1503')&&initial.units.some(u=>u.id===c.recipientId)&&Number.isFinite(c.coefficient)&&c.coefficient>=0&&c.coefficient<=100000&&Number.isInteger(c.level)&&c.level>=1&&c.level<=100);
 if(persistent&&!historyValid)warnings.push('Invalid secondary queue history.');
 const snapshotQueue=()=>{if(persistent&&historyValid)state={...state,secondaryQueue:{nextOrdinal:queue.nextOrdinal,pending:pending.map(e=>({...e,action:{...e.action}})),executedIds:[...queue.executedIds],closedInstantIds:[...closedInstantIds],originIds:[...originIds],turnHistory:turnHistory.map(t=>({...t})),attacks:attackRecords.map(a=>({...a,enemyIds:[...a.enemyIds]})),pearlCharges:pearlCharges.map(c=>({...c}))}};};
 // A completed boundary can exhaust the chain budget. Ordinary steps
 // may still run, but no more secondary requests may be consumed.
 const budget=dispatch?.maxActions??32,prior=dispatch?.priorActions??0;
 const dispatchEnabled=!!dispatch&&Number.isInteger(budget)&&budget>=1&&budget<=100&&Number.isInteger(prior)&&prior>=0&&prior<=budget;
 const limit=dispatchEnabled?budget-prior:0;
 if(dispatch&&!dispatchEnabled)warnings.push('Invalid automatic action budget; requests retained without execution.');
 const syncFaces=(current:TeamResourceState,previous?:TeamResourceState)=>{
  // Stable source-scoped IDs permit refresh without stacking and precise removal.
  const ids=['faces:sparxie-def','faces:waveflair-spd'];
  for(const unit of (previous??current).units)for(const effectId of ids)timeline.push({kind:'deactivate',sourceUnitId:unit.id,effectId});
  if(!current.ascended||!ascended||current.ascended.rank!==ascended.rank||current.ascended.ahaUnitId!==ascended.ahaUnitId)return;
  const add=(source:TeamResourceState['units'][number],effectId:string,label:string,value:number,channel:EffectDefinition['channel'])=>{
   if(!Number.isFinite(value)||value<0){warnings.push(label+': missing ranked coefficient.');return;}
   const definition:EffectDefinition={id:effectId,label,source:{kind:'character',id:source.characterId,characterId:source.characterId,abilityId:source.characterId+'29'},trigger:'status_applied',recipient:'allies',channel,formula:{kind:'constant',value},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'scenario'},sampling:'snapshot',order:0};
   for(const target of current.units)timeline.push({kind:'activate',definition,input:{sourceUnitId:source.id,sourceCharacterId:source.characterId,targetUnitId:target.id,targetSide:'ally',event:'status_applied'}});
  };
  for(const source of current.units){
   if(source.characterId==='1501')add(source,ids[0],'Sparxie · Ascended team DEF ignore',(ascended.params['1501']?.[0]??NaN)*100,{kind:'damage',stat:'defIgnore'});
   const roster=ascended.elationUnitIds;
   if(source.characterId==='1513'&&ascended.completeRoster&&ascended.waveflairTraceUnits?.includes(source.id)&&roster?.length===2&&roster.includes(source.id)&&roster.includes(ascended.ahaUnitId))add(source,ids[1],'Waveflair · Ascended team SPD',(ascended.params['1513']?.[1]??NaN)*100,{kind:'stat',stat:'SPD%'});
  }
 };
 if(initial.ascended&&(!persistent||historyValid))syncFaces(initial);
 const publish=(result:ReturnType<typeof advanceTeamResources>,index:number,previous:TeamResourceState,event?:TeamResourceEvent)=>{
  warnings.push(...result.warnings);
  for(const action of result.actions){if(persistent&&action.mechanicId==='waveflairFervor'){state={...state,units:state.units.map(u=>u.id===action.unitId?{...u,control:{...u.control,waveflairEnhancedReady:false}}:u)};}const ordinal=queue.nextOrdinal++;const entry={id:'secondary:'+ordinal,ordinal,step:index,action:{...action}};requests.push(entry);pending.push(entry);}
  for(const signal of result.signals)signals.push({step:index,signal});
  if(result.facesTransition){facesTransitions.push({step:index,transition:result.facesTransition});syncFaces(state,previous);}
  if((event?.kind==='turnEnded'||event?.kind==='turnStarted')&&!result.warnings.length)timeline.push({kind:'turn',event:event.kind==='turnEnded'?'turn_end':'turn_start',unitId:event.unitId});
  for(const buff of result.buffs){
   if(!state.units.some(u=>u.id===buff.unitId&&u.characterId==='1511')||!Number.isFinite(buff.value)||buff.value<0||!Number.isInteger(buff.turns)||buff.turns<1||buff.turns>1000){warnings.push('Invalid Aha buff request excluded.');continue;}
   const definition:EffectDefinition={id:'151104:punchline-crit',label:'Aha Talent · Punchline CRIT DMG',source:{kind:'character',id:'1511',characterId:'1511',abilityId:'151104'},trigger:'status_applied',recipient:'allies',channel:{kind:'stat',stat:'CRIT DMG'},formula:{kind:'constant',value:buff.value},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:buff.turns,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
   for(const target of state.units)timeline.push({kind:'activate',definition,input:{sourceUnitId:buff.unitId,sourceCharacterId:'1511',targetUnitId:target.id,targetSide:'ally',event:'status_applied'}});
  }
 };
 const process=(event:TeamResourceEvent,index:number)=>{
  const previous=state,result=advanceTeamResources(state,event,talents,ascended);
  state=result.state;publish(result,index,previous,event);
 };
 const rankedParams=(id:string,ability:string)=>{
  const levels=ranked?.profiles[id]?.traceLevels as Record<string,unknown>|undefined;
  const level=Number(levels?.[ability]);
  return Number.isInteger(level)&&level>=1?ranked?.skills[ability]?.params?.[level-1]:undefined;
 };
 // Apply after all Fox packets. A previous application can benefit the next
 // attack, but the isolated preview checkbox must not duplicate the live effect.
 const foxEffects=(id:string,targets:readonly string[]):ReplayStep[]|null=>{
  const trace=ranked?.profiles[id]?.majorTraceParams?.['1505102'];
  if(!trace)return [];
  if(!Number.isFinite(trace[0])||trace[0]<0||!Number.isInteger(trace[1])||trace[1]<1||trace[1]>100)return null;
  const definition:EffectDefinition={id:'1505102:fox',label:'Weigh All Truths',source:{kind:'character',id:'1505',characterId:'1505',abilityId:'1505102'},trigger:'status_applied',recipient:'enemy',channel:{kind:'damage',stat:'vulnerability'},formula:{kind:'constant',value:trace[0]*100},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:trace[1],clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
  return [...new Set(targets)].map(targetUnitId=>({kind:'activate',definition,input:{sourceUnitId:id,sourceCharacterId:'1505',targetUnitId,targetSide:'enemy',event:'status_applied'}}));
 };
 // Only conventional attack basics/skills and explicitly documented exceptions.
 // No generic suffix inference: support, special or triggered actions remain unbound.
 const basicActions=new Set(['sparxieBasic','pearlBasic','sw999Basic','waveflairBasic','tb8009Basic','tb8010Basic','evanesciaBasic','yaoBasic','ahaBasic']);
 const paidActions=new Set(['sw999Skill','waveflairSkill','tb8009Skill','tb8010Skill','evanesciaSkill','ahaSkill','kafkaSkill']);
 const freeAttacks=new Set(['sw999EnhancedBasic','sparxieUltimate','waveflairUltimate','evanesciaUltimate','ahaUltimate','kafkaUltimate']);
 const enqueue=(index:number,action:ResourceActionRequest)=>{const ordinal=queue.nextOrdinal++;const entry={id:'secondary:'+ordinal,ordinal,step:index,action};requests.push(entry);pending.push(entry);};
 const recordAction=(index:number,id:string,unitId:string,mechanicId:string,attack:boolean,enemyIds:string[]=[])=>{
  const transaction=state.skillPoints?.transactions[id];
  if(transaction)actionSpRecords.push({step:index,actionId:id,unitId,mechanicId,attack,...{spent:transaction.spent,thrillSpent:transaction.thrillSpent,gained:transaction.gained,effectiveSpent:transaction.spent+transaction.thrillSpent}});
  if(persistent&&transaction){
   const spent=transaction.spent+transaction.thrillSpent;
   if(attack&&enemyIds.length)attackRecords.push({id,unitId,enemyIds:[...enemyIds],spent,completed:false});
   const sw=state.units.filter(u=>u.characterId==='1506'&&u.control.godmode&&u.resources.banger>0);
   if(sw.length>1&&spent>0){warnings.push('Multiple active Silver Wolf zones require explicit priority.');return;}
   if(spent&&state.skillPoints){
    const sp=state.skillPoints;
    const paidLoot=sw.length?{ownerId:sw[0].id,expired:0}:null;
    state={...state,skillPoints:{...sp,transactions:{...sp.transactions,[id]:{...transaction,paidLoot}}}};
   }
   for(const owner of sw)for(let i=0;i<spent;i++)enqueue(index,{unitId:owner.id,mechanicId:'sw999PaidLoot',triggerId:id,transactionId:id,certifiedBangerPoints:owner.resources.banger});
  }
 };
 const drain=(index:number,remaining:number,allocation?:{enemyIds?:readonly string[];randomTargets?:readonly string[]})=>{
  if(!dispatchEnabled||!dispatch){if(!persistent)pending.length=0;return;}
  if(persistent&&!historyValid)return;
  while(pending.length&&remaining-- >0){
   if(executed.length>=limit){warnings.push('Automatic action budget reached; remaining requests were not executed.');if(!persistent)pending.length=0;break;}
   const entry=pending[0];
   if(!persistent)pending.shift();
   const action=entry.action,unit=state.units.find(u=>u.id===action.unitId),profile=dispatch.profiles[action.unitId];
   if(persistent&&action.mechanicId==='sw999WaveTurn'){
    if(unit?.characterId!=='1506'||unit.silverWolfLifecycle?.pendingBasic!==action.triggerId||unit.silverWolfLifecycle?.progress?.waveId!==action.enemyId||unit.silverWolfLifecycle?.progress?.interrupted){warnings.push('Invalid wave continuation receipt.');break;}
    const open=turnHistory.find(t=>!t.closed);
    if(open){
     if(open.unitId!==unit.id){warnings.push('Wave continuation requires Silver Wolf active turn.');break;}
     const extensionId='wave-extension:'+JSON.stringify([open.id,unit.id]);
     if(!originIds.has(extensionId)){
      state={...state,units:state.units.map(u=>u.id===unit.id?{...u,bangerGrants:u.bangerGrants.map(g=>g.remainingTurns===null?g:{...g,remainingTurns:g.remainingTurns+1})}:u)};
      timeline.push({kind:'extendRecipientBuffs',unitId:unit.id});originIds.add(extensionId);
     }
    }
    pending.shift();queue.executedIds.push(entry.id);executed.push(entry);continue;
   }
   if(persistent&&action.mechanicId==='sw999PaidLoot'){warnings.push('Resolve queued paid Loot using explicit reward and roll boundary.');break;}
   if(persistent&&(action.mechanicId==='yaoGreatBoon'||action.mechanicId==='pearlNextAttack')){
    const packet=action.packet,record=attackRecords.find(a=>a.id===action.triggerId&&a.completed);
    if(!packet||!record||record.unitId!==action.unitId||!action.enemyId||!record.enemyIds.includes(action.enemyId)||packet.attackerUnitId!==unit?.id||validateActionPacket(packet)||packet.kind!=='elation'||packet.source?.characterId!==(action.mechanicId==='yaoGreatBoon'?'1502':'1503')){warnings.push('Invalid queued attack-linked damage.');break;}
    pending.shift();queue.executedIds.push(entry.id);executed.push(entry);timeline.push({kind:'hit',packet,attackerId:unit!.id,enemyId:action.enemyId});continue;
   }
   const expected=action.mechanicId==='evanesciaFox'?'1505':action.mechanicId==='waveflairFervor'?'1513':null;
   if(!unit||!profile||!expected||unit.characterId!==expected||profile.characterId!==expected||!profile.enemyId){warnings.push('Missing or mismatched automatic action profile: '+action.unitId);if(persistent)break;continue;}
   const p=talents[unit.id]?.characterId===expected?talents[unit.id].params:undefined;
   if(expected==='1505'&&(!p||!Number.isFinite(p[3])||p[3]<0||!Number.isFinite(profile.maxEnergy)||profile.maxEnergy!<=0||!Number.isInteger(profile.bangerDuration)||profile.bangerDuration!<1||profile.bangerDuration!>100)){warnings.push('Master Fox Energy regeneration requires recorded Talent, Max Energy and Banger duration.');if(persistent)break;continue;}
   if(persistent&&expected==='1513'&&(!p||!Number.isFinite(p[0])||p[0]<=0||!Number.isFinite(p[3])||p[3]<p[0]||!Number.isFinite(p[4])||p[4]<0||action.fixedPunchline!==p[4]||!Number.isFinite(action.fervor)||action.fervor!<p[0]||action.fervor!>p[3]||unit.control.waveflairEnhancedReady)){warnings.push('Invalid or already completed Fervor trigger snapshot.');break;}
   if(persistent&&expected==='1505'&&(!Number.isFinite(p?.[2])||p![2]<=0||action.energyAccumulated!==p![2])){warnings.push('Invalid Master Fox threshold snapshot.');break;}
   let packets:readonly ActionPacket[];
   try{packets=dispatch.buildAction(action,state);}catch{warnings.push('Automatic action builder threw: '+action.mechanicId);if(persistent)break;continue;}
   if(!packets.length||packets.some(packet=>validateActionPacket(packet)||packet.source?.characterId!==expected||packet.source.actionId!==action.mechanicId||packet.target!=='inspected')){warnings.push('Automatic action packet unavailable or invalid: '+action.mechanicId);if(persistent)break;continue;}
   const allocated:{packet:ActionPacket;enemyId:string}[]=[];
   if(persistent&&allocation?.enemyIds){
    const ids=allocation.enemyIds,random=allocation.randomTargets;
    if(ids.length<1||ids.length>5||new Set(ids).size!==ids.length||ids.some(id=>!id.trim())||!ids.includes(profile.enemyId)){warnings.push('Invalid secondary action enemy roster.');break;}
    // Strict ranked multi-target route: Fox area packets, Waveflair area then random bounces.
    const seq=ranked?buildResourceAction({state,unitId:unit.id,mechanicId:action.mechanicId,profiles:ranked.profiles,skills:ranked.skills,context:ascended,request:action}):null;
    if(!seq?.events.length||seq.events.some(packet=>validateActionPacket(packet)||packet.source?.characterId!==expected||packet.source.actionId!==action.mechanicId||packet.target!=='inspected')||(expected==='1505'&&seq.events.some(packet=>!packet.isFollowUp))||(expected==='1513'&&seq.events.length!==2)){warnings.push('Ranked secondary action allocation unavailable.');break;}
    let cursor=0,invalid=false;
    for(const [i,packet] of seq.events.entries()){
     if(expected==='1513'&&i===1){
      const targets=random??(ids.length===1?Array(packet.count).fill(ids[0]):[]);
      if(targets.length!==packet.count||targets.some(id=>!ids.includes(id))){invalid=true;break;}
      for(const enemyId of targets)allocated.push({packet:{...packet,count:1},enemyId});
      cursor=targets.length;
     }else for(const enemyId of ids)allocated.push({packet,enemyId});
    }
    if(invalid||random&&random.length!==cursor){warnings.push('Invalid secondary random target allocation.');break;}
   }else{
    if(allocation?.randomTargets){warnings.push('Secondary random targets require explicit roster.');break;}
    for(const packet of packets)allocated.push({packet,enemyId:profile.enemyId});
   }
   // In persistent mode stage all existing post-action resource boundaries first.
   const staged: {event:TeamResourceEvent;result:ReturnType<typeof advanceTeamResources>}[]=[];
   let after=state;
   if(persistent&&expected==='1505'){
    const events:TeamResourceEvent[]=[{kind:'evanesciaEnergyGain',unitId:unit.id,amount:p![3],maxEnergy:profile.maxEnergy!,duration:profile.bangerDuration!},{kind:'attack',unitId:unit.id}];
    for(const event of events){const result=advanceTeamResources(after,event,talents,ascended);staged.push({event,result});if(result.warnings.length)break;after=result.state;}
    if(staged.some(x=>x.result.warnings.length)){warnings.push('Secondary action rolled back: '+action.mechanicId,...staged.flatMap(x=>x.result.warnings));break;}
   }
   const effects=expected==='1505'?foxEffects(unit.id,allocated.map(a=>a.enemyId)):[];
   if(!effects){warnings.push('Invalid Master Fox Vulnerability trace.');break;}
   if(persistent){pending.shift();queue.executedIds.push(entry.id);}
   for(const {packet,enemyId} of allocated)timeline.push({kind:'hit',packet:{...packet,attackerUnitId:unit.id,...(packet.kind==='elation'?{pointsOverride:expected==='1513'?action.fixedPunchline:packet.usingBanger?action.certifiedBangerPoints:packet.pointsOverride??state.punchline}:{})},attackerId:unit.id,enemyId});
   timeline.push(...effects);
   if(persistent&&expected==='1513')state={...state,units:state.units.map(u=>u.id===unit.id?{...u,control:{...u.control,waveflairEnhancedReady:true}}:u)};
   executed.push(entry);
   if(persistent){for(const item of staged){const before=state;state=item.result.state;publish(item.result,index,before,item.event);}}
   if(!persistent&&expected==='1505')process({kind:'evanesciaEnergyGain',unitId:unit.id,amount:p![3],maxEnergy:profile.maxEnergy!,duration:profile.bangerDuration!},index);
   // Fox is explicitly a follow-up attack; Waveflair's normal Elation skill
   // is not assumed to count as an attack for further Talent triggers.
   if(!persistent&&expected==='1505')process({kind:'attack',unitId:unit.id},index);
  }
 };
 const validEnemies=(ids:readonly string[])=>ids.length>=1&&ids.length<=5&&ids.every(id=>!!id.trim())&&new Set(ids).size===ids.length;
 for(const [index,step] of steps.entries()){
  if(persistent&&!historyValid)break;
  if(step.kind==='combatTurn'){
   const open=turnHistory.find(t=>!t.closed),unit=state.units.find(u=>u.id===step.unitId);
   if(!persistent||!unit||!validId(step.turnId)||!['start','end'].includes(step.boundary)||pending.length||attackRecords.some(a=>!a.completed)||state.units.some(u=>u.silverWolfLifecycle?.pendingBasic)){warnings.push('Tracked turn requires resolved actions and owned unit.');continue;}
   if(step.boundary==='start'&&(open||turnHistory.some(t=>t.id===step.turnId)||step.turnKind==='extra')||step.boundary==='end'&&(!open||open.id!==step.turnId||open.unitId!==unit.id)){warnings.push('Invalid or duplicate tracked turn boundary.');continue;}
   const event:TeamResourceEvent=step.boundary==='start'?{kind:'turnStarted',unitId:unit.id,turnId:step.turnId}:{kind:'turnEnded',unitId:unit.id};
   const before=state,result=advanceTeamResources(state,event,talents,ascended);
   if(result.warnings.length){warnings.push(...result.warnings);continue;}
   state=result.state;
   if(step.boundary==='start')turnHistory.push({id:step.turnId,unitId:unit.id,kind:'normal',closed:false});else open!.closed=true;
   publish(result,index,before,event);continue;
  }
  if(step.kind==='expirePaidLoot'){
   const head=pending[0],owner=state.units.find(u=>u.id===head?.action.unitId);
   if(!persistent||!head||head.id!==step.expectedId||head.action.mechanicId!=='sw999PaidLoot'||!owner||owner.control.godmode&&owner.resources.banger>0||executed.length>=limit){warnings.push('Paid Loot expiration requires ineligible matching queue head and execution budget.');continue;}
   const id=head.action.transactionId!,sp=state.skillPoints!,tx=sp.transactions[id];
   const paidLoot={ownerId:owner.id,expired:(tx.paidLoot?.expired??0)+1};
   state={...state,skillPoints:{...sp,transactions:{...sp.transactions,[id]:{...tx,paidLoot}}}};
   pending.shift();queue.executedIds.push(head.id);executed.push(head);continue;
  }
  if(step.kind==='dispatchSecondary'){
   if(!persistent||!dispatchEnabled||!pending.length||step.expectedId!==undefined&&step.expectedId!==pending[0].id){warnings.push('Secondary dispatch requires an available FIFO head and matching identity.');continue;}
   drain(index,1,step);continue;
  }
  if(step.kind==='silverWolfBounce'||step.kind==='silverWolfWaveInterrupt'||step.kind==='silverWolfWaveResume'||step.kind==='silverWolfFinalHit'){
   const unit=state.units.find(u=>u.id===step.unitId&&u.characterId==='1506'),history=unit?.silverWolfLifecycle,progress=history?.progress;
   if(!unit?.control.godmode||!history||!progress||history.pendingBasic!==step.actionId){warnings.push('No matching staged Enhanced Basic progression.');continue;}
   const next={...progress};
   const due=progress.lootAfter[progress.lootResolved];
   if(step.kind==='silverWolfWaveInterrupt'){
    if(progress.interrupted||progress.finalEmitted||step.waveId!==progress.waveId||persistent&&pending.some(e=>e.action.mechanicId==='sw999WaveTurn'&&e.action.unitId===unit.id)){warnings.push('Invalid or duplicate wave interruption.');continue;}
    next.interrupted=true;
    waveTransitions.push({step:index,unitId:unit.id,actionId:step.actionId,waveId:step.waveId,kind:'interrupted'});
   }else if(step.kind==='silverWolfWaveResume'){
    if(!progress.interrupted||!step.waveId.trim()||progress.waveIds.includes(step.waveId)||!validEnemies(step.enemyIds)){warnings.push('Invalid or duplicate wave continuation.');continue;}
    if(persistent)enqueue(index,{unitId:unit.id,mechanicId:'sw999WaveTurn',triggerId:step.actionId,enemyId:step.waveId,certifiedBangerPoints:unit.resources.banger});
    next.interrupted=false;next.waveId=step.waveId;next.waveIds=[...progress.waveIds,step.waveId];next.enemyIds=[...step.enemyIds];
    waveTransitions.push({step:index,unitId:unit.id,actionId:step.actionId,waveId:step.waveId,kind:'resumed',extraTurnRequested:true,buffExtensionRequested:true});
   }else{
    if(progress.interrupted||progress.finalEmitted||!ranked||persistent&&pending.some(e=>e.action.mechanicId==='sw999WaveTurn'&&e.action.unitId===unit.id)){warnings.push('Enhanced Basic damage boundary unavailable.');continue;}
    const sequence=buildResourceAction({state,unitId:unit.id,mechanicId:'sw999EnhancedBasic',profiles:ranked.profiles,skills:ranked.skills,context:ascended});
    const bounce=sequence?.events[0],final=sequence?.events[1];
    if(!bounce||!final||sequence!.events.length!==2||bounce.count!==progress.bounceTotal||validateActionPacket(bounce)||validateActionPacket(final)){warnings.push('Recorded Enhanced Basic damage unavailable.');continue;}
    if(step.kind==='silverWolfBounce'){
     const end=step.start+step.targets.length;
     if(step.start!==progress.nextBounce||!step.targets.length||end>progress.bounceTotal||due!==undefined&&end>due||step.targets.some(id=>!progress.enemyIds.includes(id))){warnings.push('Invalid bounce cursor, target or unresolved Loot checkpoint.');continue;}
     for(const enemyId of step.targets)timeline.push({kind:'hit',packet:{...bounce,count:1,attackerUnitId:unit.id},attackerId:unit.id,enemyId});
     next.nextBounce=end;
    }else{
     if(progress.nextBounce!==progress.bounceTotal||history.freeRemaining!==0){warnings.push('Final hit requires all bounces and Loot checkpoints resolved.');continue;}
     const packet={...final,coefficient:final.coefficient*(ranked.profiles[unit.id].settings.enemyCount??1)/progress.enemyIds.length,count:1,attackerUnitId:unit.id};
     if(validateActionPacket(packet)){warnings.push('Invalid final split packet.');continue;}
     for(const enemyId of progress.enemyIds)timeline.push({kind:'hit',packet,attackerId:unit.id,enemyId});
     next.finalEmitted=true;
    }
   }
   state={...state,units:state.units.map(u=>u.id===unit.id?{...u,silverWolfLifecycle:{...history,progress:next}}:u)};
   continue;
  }
  if(step.kind==='silverWolfUltimate'||step.kind==='silverWolfBasicComplete'){
   const unit=state.units.find(u=>u.id===step.unitId),profile=ranked?.profiles[step.unitId];
   if(unit?.characterId!=='1506'||profile?.id!==unit.id||profile.characterId!=='1506'||!rankedParams(unit.id,'150604')||(step.kind==='silverWolfUltimate'&&!rankedParams(unit.id,'150603'))){warnings.push('Silver Wolf lifecycle requires linked ranked profile.');continue;}
   const talent=rankedParams(unit.id,'150604')!;
   const result=advanceTeamResources(state,{kind:step.kind==='silverWolfUltimate'?'silverWolfGodmodeEnter':'silverWolfBasicComplete',unitId:unit.id,actionId:step.actionId},{...talents,[unit.id]:{characterId:'1506',params:talent}},ascended);
   if(result.warnings.length){warnings.push(...result.warnings);continue;}
   const entry=step.kind==='silverWolfUltimate'?profile.majorTraceParams?.['1506103']:undefined;
   const bonus=entry?advanceTeamResources(result.state,{kind:'silverWolfTraceMMR',unitId:unit.id,amount:entry[0]},{...talents,[unit.id]:{characterId:'1506',params:talent}},ascended):undefined;
   if(bonus?.warnings.length){warnings.push(...bonus.warnings);continue;}
   const previous=state;state=result.state;publish(result,index,previous);
   if(bonus){state=bonus.state;publish(bonus,index,result.state);}
   if(persistent&&step.kind==='silverWolfBasicComplete'&&unit.silverWolfLifecycle?.progress?.finalEmitted){const ids=unit.silverWolfLifecycle.progress.enemyIds;if(!attackRecords.some(a=>a.id===step.actionId))attackRecords.push({id:step.actionId,unitId:unit.id,enemyIds:[...ids],spent:0,completed:false});}
   const next=state.units.find(u=>u.id===unit.id)!;
   if(step.kind==='silverWolfUltimate'){
    if(lootStates[unit.id])lootStates[unit.id]={...lootStates[unit.id],chance:1};
    else lootResetPending.add(unit.id);
   }
   godmodeTransitions.push({step:index,unitId:unit.id,actionId:step.actionId,kind:step.kind==='silverWolfUltimate'?'entered':next.control.godmode?'basicCompleted':'exited',enhancedBasics:next.control.enhancedBasics,...(step.kind==='silverWolfUltimate'?{actionAdvance:100}:{})});
   continue;
  }
  if(step.kind==='sparxieFarming'){
   const profile=ranked?.profiles[step.unitId],unit=state.units.find(u=>u.id===step.unitId);
   const p=rankedParams(step.unitId,'150109');
   if(!state.skillPoints||unit?.characterId!=='1501'||profile?.id!==unit.id||profile.characterId!=='1501'||!p||!['straightFire','unrealBanger'].includes(step.gift)||!Number.isInteger(step.cost)||step.cost<0||step.cost>1||!step.actionId.trim()){warnings.push('Farming requires recorded Sparxie rank, explicit gift and 0/1 cost boundary.');continue;}
   if(persistent&&step.cost>0&&state.units.filter(u=>u.characterId==='1506'&&u.control.godmode&&u.resources.banger>0).length>1){warnings.push('Ambiguous active Silver Wolf zones.');continue;}
   const gain=step.gift==='straightFire'?p[0]:0,points=step.gift==='straightFire'?p[2]:p[1];
   if(!Number.isInteger(gain)||gain<0||!Number.isFinite(points)||points<0){warnings.push('Invalid ranked Farming reward.');continue;}
   // Affordability before reward; do not publish a partial gift on failure.
   const paid=advanceTeamResources(state,{kind:'skillPointChange',unitId:unit.id,eventId:step.actionId,spend:step.cost,gain,useThrill:true},talents,ascended);
   if(paid.warnings.length){warnings.push(...paid.warnings);continue;}
   const earned=advanceTeamResources(paid.state,{kind:'punchlineGain',unitId:unit.id,amount:points},talents,ascended);
   if(earned.warnings.length){warnings.push(...earned.warnings);continue;}
   const bonus=earned.state.ascended&&step.gift==='straightFire'?advanceTeamResources(earned.state,{kind:'ascendedStraightFire',unitId:unit.id},talents,ascended):undefined;
   if(bonus?.warnings.length){warnings.push(...bonus.warnings);continue;}
   const previous=state;state=bonus?.state??earned.state;
   for(const outcome of [paid,earned,...(bonus?[bonus]:[])])publish(outcome,index,previous);
   recordAction(index,step.actionId,unit.id,'sparxieFarming',false);
   continue;
  }
  if(step.kind==='attackCompleted'){
   const record=attackRecords.find(a=>a.id===step.actionId),actor=state.units.find(u=>u.id===record?.unitId),profile=actor&&ranked?.profiles[actor.id];
   if(!persistent||!record||record.completed||!actor||!profile||profile.id!==actor.id||profile.characterId!==actor.characterId){warnings.push('Attack completion requires an uncompleted recorded ranked attack.');continue;}
   const staged:ResourceActionRequest[]=[];let invalid=false;
   const charges=pearlCharges.filter(c=>c.recipientId===actor.id);
   for(const c of charges){const enemyId=step.pearlTarget??(record.enemyIds.length===1?record.enemyIds[0]:undefined);if(!enemyId||!record.enemyIds.includes(enemyId)){invalid=true;break;}
    const packet:ActionPacket={label:'Pearl · next-attack Elation',kind:'elation',coefficient:c.coefficient,count:1,element:profile.element,scalingStat:'none',target:'inspected',pointsOverride:state.punchline,attackerUnitId:actor.id,source:{characterId:'1503',formId:'1503',abilityId:'150320',actionId:'pearlElationSkill',level:c.level}};
    if(validateActionPacket(packet)){invalid=true;break;}staged.push({unitId:actor.id,mechanicId:'pearlNextAttack',triggerId:record.id,packet,enemyId,certifiedBangerPoints:0});
   }
   const boonCasters=state.units.filter(u=>u.characterId==='1502'&&u.resources.banger>0);
   // Sample only the caster’s Elation at the explicit attack-completion
   // boundary. Preserve the triggering actor’s own CRIT and damage modifiers.
   const activeAtTrigger=boonCasters.length?replayActionEffects(timeline.filter(s=>s.kind!=='hit'),initialEffects).active:[];
   const currentStats=Object.fromEntries(timeline.flatMap(s=>s.kind==='stats'?[[s.unitId,s.stats]]:[]));
   for(const yao of boonCasters){
    const yp=ranked?.profiles[yao.id],p=rankedParams(yao.id,'150204'),level=Number((yp?.traceLevels as Record<string,unknown>|undefined)?.['150204']),baseFloor=yp?.stats.find(s=>s.stat==='Elation')?.value;
    const effects=readActiveEffects(activeAtTrigger.filter(e=>e.input.targetSide==='ally'&&e.input.targetUnitId===yao.id&&e.definition.channel.kind==='stat'&&e.definition.channel.stat==='Elation'),currentStats);
    if(effects.some(e=>e.status==='invalid'||e.status==='unsupported')){invalid=true;break;}
    const floor=baseFloor===undefined?undefined:baseFloor+effects.reduce((sum,e)=>sum+(e.status==='applied'?e.value:0),0);
    const count=record.spent>0?2:1,targets=step.boonTargets?.[yao.id]??(record.enemyIds.length===1?Array(count).fill(record.enemyIds[0]):[]);
    const boost=state.ascended?ascended?.params['1502']?.[0]:0;
    if(!yp||yp.id!==yao.id||yp.characterId!=='1502'||!p||!Number.isFinite(p[0])||p[0]<0||!Number.isInteger(level)||level<1||!Number.isFinite(floor)||floor!<0||boost===undefined||!Number.isFinite(boost)||targets.length!==count||targets.some(id=>!record.enemyIds.includes(id))){invalid=true;break;}
    for(const enemyId of targets){const packet:ActionPacket={label:'Great Boon · extra Elation',kind:'elation',coefficient:p[0]*100*(1+boost),count:1,element:profile.element,scalingStat:'none',target:'inspected',usingBanger:true,pointsOverride:yao.resources.banger,minimumElation:floor,attackerUnitId:actor.id,source:{characterId:'1502',formId:'1502',abilityId:'150204',actionId:'yaoGreatBoon',level}};if(validateActionPacket(packet)){invalid=true;break;}staged.push({unitId:actor.id,mechanicId:'yaoGreatBoon',triggerId:record.id,packet,enemyId,certifiedBangerPoints:yao.resources.banger});}
   }
   if(invalid){warnings.push('Invalid attack-linked secondary allocation or ranked coefficient.');continue;}
   const result=advanceTeamResources(state,{kind:'attack',unitId:actor.id},talents,ascended);
   if(result.warnings.length){warnings.push(...result.warnings);continue;}
   const before=state;state=result.state;record.completed=true;pearlCharges=pearlCharges.filter(c=>c.recipientId!==actor.id);for(const action of staged)enqueue(index,action);publish(result,index,before);continue;
  }
  if(step.kind==='pearlNextAttack'){
   if(persistent){warnings.push('Use recorded attackCompleted boundary for explicit Pearl scheduling.');continue;}
   const profile=ranked?.profiles[step.unitId],unit=state.units.find(u=>u.id===step.unitId);
   if(!step.attackId.trim()||pearlAttacks.has(step.attackId)||!step.enemyId||!profile||profile.id!==step.unitId||unit?.characterId!==profile.characterId){warnings.push('Invalid or duplicate Pearl attack boundary.');continue;}
   const charges=pearlCharges.filter(c=>c.recipientId===step.unitId);
   const packets=charges.map(c=>({label:'Pearl · next-attack Elation',kind:'elation' as const,coefficient:c.coefficient,count:1,element:profile.element,scalingStat:'none' as const,target:'inspected' as const,trigger:'attack' as const,pointsOverride:state.punchline,attackerUnitId:unit.id,source:{characterId:'1503',formId:'1503',abilityId:'150320',actionId:'pearlElationSkill',level:c.level}}));
   if(packets.some(p=>validateActionPacket(p))){warnings.push('Invalid Pearl next-attack packet.');continue;}
   pearlAttacks.add(step.attackId);
   for(const packet of packets)timeline.push({kind:'hit',packet,attackerId:unit.id,enemyId:step.enemyId,instantEligible:false});
   pearlCharges=pearlCharges.filter(c=>c.recipientId!==unit.id);
   continue;
  }
  if(step.kind==='ahaInstant'){
   const {instantId,ahaUnitId,participants,consumed,enemyId,enemyCount}=step;
   const aha=state.units.find(u=>u.id===ahaUnitId&&u.characterId==='1511');
   const universal=ahaUnitId===undefined&&!state.units.some(u=>u.characterId==='1511')&&!state.ascended;
   if(universal&&(!persistent||participants.length===0||!ranked||state.units.some(u=>!ranked.profiles[u.id]||ranked.profiles[u.id].characterId!==u.characterId)||state.units.some(u=>ranked.profiles[u.id].path.toLowerCase()==='elation'&&!participants.includes(u.id))||consumed!==state.punchline||consumed<=0)){warnings.push('Universal natural Instant requires full linked Elation roster and positive full Punchline balance.');continue;}
   if(!ranked||(!aha&&!universal)||!instantId||instants.some(i=>i.id===instantId)||persistent&&closedInstantIds.has(instantId)||!enemyId||!Number.isInteger(enemyCount)||enemyCount<1||enemyCount>5||!Number.isFinite(consumed)||consumed<0||consumed>state.punchline||new Set(participants).size!==participants.length||participants.length>state.units.length||participants.some(id=>!state.units.some(u=>u.id===id)||ranked.profiles[id]?.path.toLowerCase()!=='elation')){
    warnings.push('Invalid or duplicate Aha Instant or participant selection.');continue;
   }
   const targetIds=step.enemyIds??(enemyCount===1?[enemyId]:undefined);
   if(targetIds&&(targetIds.length!==enemyCount||new Set(targetIds).size!==enemyCount||!targetIds.includes(enemyId)||targetIds.some(id=>!id.trim()))){warnings.push('Invalid Instant enemy roster.');continue;}
   if(step.randomTargets&&!targetIds){warnings.push('Explicit random allocation requires enemy roster.');continue;}
   // Participant order is explicit, not an invented automatic selection rule.
   const ordered=universal?[...participants]:[...participants.filter(id=>id!==ahaUnitId),ahaUnitId!];
   const active=!!state.ascended;
   const start=advanceTeamResources(state,active?{kind:'ascendedInstantStart',unitId:ahaUnitId!,instantId,consumed}:{kind:'punchlineSpend',amount:consumed},talents,ascended);
   if(start.warnings.length){warnings.push(...start.warnings);continue;}
   let staged=start.state;
   const hits:ReplayStep[]=[];
   const stagedResults:ReturnType<typeof advanceTeamResources>[]=[start];
   const stagedResets:string[]=[];
   let stagedPearl=[...pearlCharges];
   const inlineExecuted:ResourceActionRequest[]=[];
   const inlineResults=new Set<ReturnType<typeof advanceTeamResources>>();
   if(step.inlineFox&&(!persistent||!targetIds||pending.length||!dispatchEnabled)){warnings.push('Inline Fox requires explicit queue, enemy roster, dispatch budget and empty prior queue.');continue;}
   let shareCoefficient:number|undefined=universal?0:undefined,failed=false;
   let expectedHits=0;
   const hitPlan:InstantDamageGroup['hitPlan'][number][]=[];
   const allocatedRandom=new Set<string>();
   for(const id of ordered){
    const u=staged.units.find(x=>x.id===id)!;
    const ids:Record<string,string>={'1501':'sparxieElationSkill','1502':'yaoElationSkill','1505':'evanesciaElationSkill','8009':'tb8009ElationSkill','8010':'tb8010ElationSkill','1511':'ahaElationSkill'};
    if(u.characterId==='1503'){
     const p=rankedParams(id,'150320'),profile=ranked.profiles[id];
     const roster=staged.units.map(x=>ranked.profiles[x.id]);
     if(!profile||profile.id!==id||profile.characterId!=='1503'||roster.some((p,i)=>!p||p.id!==staged.units[i].id||p.characterId!==staged.units[i].characterId||!p.path)){failed=true;warnings.push('Pearl requires complete linked roster.');break;}
     const count=roster.filter(p=>p.path.toLowerCase()==='elation').length;
     const coefficient=p?.[Math.min(4,count)-1],level=Number((profile.traceLevels as Record<string,unknown>)?.['150320']);
     if(coefficient===undefined||!Number.isFinite(coefficient)||coefficient<0||coefficient>1000||!Number.isInteger(level)||level<1||level>100){failed=true;warnings.push('Pearl next-attack coefficient unavailable.');break;}
     // Refresh one pending charge per source/recipient; no immediate hit.
     stagedPearl=stagedPearl.filter(c=>c.sourceId!==id);
     for(const ally of staged.units)stagedPearl.push({sourceId:id,recipientId:ally.id,coefficient:coefficient*100,level});
     continue;
    }
    if(persistent&&u.characterId==='1513'&&pending.some(e=>e.action.unitId===id&&e.action.mechanicId==='waveflairFervor')){failed=true;warnings.push('Resolve pending Fervor action before Waveflair Instant participation.');break;}
    const mechanicId=u.characterId==='1513'?(u.control.waveflairEnhancedReady?'waveflairEnhancedElation':'waveflairElationSkill'):u.characterId==='1506'?(u.control.godmode?'sw999EnhancedElation':'sw999ElationSkill'):ids[u.characterId];
    if(!mechanicId){failed=true;warnings.push('Instant participant requires unresolved non-damage resource transition: '+id);break;}
    const seq=buildResourceAction({state:staged,unitId:id,mechanicId,profiles:ranked.profiles,skills:ranked.skills,context:ascended,instantPoints:consumed,instantEnemyCount:enemyCount});
    const trace=u.characterId==='1506'?ranked.profiles[id]?.majorTraceParams?.['1506102']:undefined;
    if(trace){
     if(![trace[0],trace[1],trace[2],trace[3]].every(n=>Number.isInteger(n)&&n>=0)||trace[0]<=0||trace[1]<=trace[0]){
      failed=true;warnings.push('Invalid Silver Wolf MMR thresholds.');break;
     }
     const amount=(consumed>=trace[0]?trace[2]:0)+(consumed>=trace[1]?trace[3]:0);
     if(amount){
      const bonus=advanceTeamResources(staged,{kind:'silverWolfTraceMMR',unitId:id,amount},talents,ascended);
      if(bonus.warnings.length){failed=true;warnings.push(...bonus.warnings);break;}
      staged=bonus.state;stagedResults.push(bonus);
     }
    }
    if(u.characterId==='1506'&&!u.control.godmode){
     const amount=rankedParams(id,'150620')?.[0];
     if(!seq||amount===undefined||!Number.isFinite(amount)||amount<0||seq.events.length||!seq.state?.some(x=>x.label==='Hidden MMR gained'&&x.value===amount)){failed=true;warnings.push('Regular Silver Wolf Elation Skill unavailable: '+id);break;}
     const result=advanceTeamResources(staged,{kind:'silverWolfElationMMR',unitId:id,amount},talents,ascended);
     if(result.warnings.length){failed=true;warnings.push(...result.warnings);break;}
     staged=result.state;stagedResults.push(result);continue;
    }
    if(!seq?.events.length||seq.notes.some(note=>note.includes('invalid or missing coefficient/hit count')||note.includes('base action only'))||seq.events.some(packet=>validateActionPacket(packet)||packet.target!=='inspected'||packet.kind!=='elation'||packet.source?.characterId!==u.characterId||packet.source.actionId!==mechanicId)){failed=true;warnings.push('Instant participant action unavailable: '+id);break;}
    if(u.characterId==='1502'){
     const p=rankedParams(id,'150220');
     if(!p||!Number.isFinite(p[2])||p[2]<0||p[2]>100||!Number.isInteger(p[3])||p[3]<1||p[3]>1000){failed=true;warnings.push('Recorded Woe’s Whisper coefficients unavailable: '+id);break;}
     const definition:EffectDefinition={id:'150220:woe',label:'Yao Guang · Woe’s Whisper',source:{kind:'character',id:'1502',characterId:'1502',abilityId:'150220'},trigger:'status_applied',recipient:'enemy',channel:{kind:'damage',stat:'vulnerability'},formula:{kind:'constant',value:p[2]*100},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:p[3],clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
     for(const targetId of targetIds??[enemyId])hits.push({kind:'activate',definition,input:{sourceUnitId:id,sourceCharacterId:'1502',targetUnitId:targetId,targetSide:'enemy',event:'status_applied'}});
    }
    if(u.characterId==='1506'&&u.control.godmode)stagedResets.push(id);
    if(id===ahaUnitId)shareCoefficient=seq.instantShare?.coefficient;
    // The pinned abilities have distinct area, random and split groups.
    // Preserve legacy inspected-only previews when the roster is unknown,
    // but never certify them for a multi-enemy tally.
    const emit=(packet:typeof seq.events[number],targetId:string,count:number)=>{
     const instantHitIndex=expectedHits;
     expectedHits+=count;
     for(let i=0;i<count;i++)hitPlan.push({attackerId:id,enemyId:targetId,packet:{...packet,count:1,attackerUnitId:id},eligible:id!==ahaUnitId});
     hits.push({kind:'hit',packet:{...packet,count,attackerUnitId:id},attackerId:id,enemyId:targetId,instantEligible:id!==ahaUnitId,instantId,instantHitIndex});
    };
    let randomIndex=0;
    const allocation=step.randomTargets?.[id];
    if(allocation)allocatedRandom.add(id);
    for(const [packetIndex,packet] of seq.events.entries()){
     if(!targetIds){emit(packet,enemyId,packet.count);continue;}
     const random=u.characterId==='1506'||(['8009','8010'].includes(u.characterId)?packetIndex===0:packetIndex>0);
     if(!random){for(const targetId of targetIds)emit(packet,targetId,packet.count);continue;}
     if(targetIds.length===1&&!allocation){emit(packet,targetIds[0],packet.count);continue;}
     const selected=allocation?.slice(randomIndex,randomIndex+packet.count);
     if(!selected||selected.length!==packet.count||selected.some(targetId=>!targetIds.includes(targetId))){failed=true;warnings.push('Missing or invalid Instant random hit allocation: '+id);break;}
     randomIndex+=packet.count;
     for(const targetId of selected)emit(packet,targetId,1);
    }
    if(failed)break;
    if(allocation&&randomIndex!==allocation.length){failed=true;warnings.push('Extra Instant random hit targets: '+id);break;}
    const poised=u.characterId==='1502'?ranked.profiles[id]?.majorTraceParams?.['1502102']:undefined;
    if(poised&&staged.skillPoints){
     const refund=advanceTeamResources(staged,{kind:'skillPointChange',unitId:id,eventId:'instant:'+JSON.stringify([instantId,id,'poised']),spend:0,gain:poised[0]},talents,ascended);
     if(refund.warnings.length){failed=true;warnings.push(...refund.warnings);break;}
     staged=refund.state;stagedResults.push(refund);
    }
    if(u.characterId==='1501'&&staged.skillPoints){
     const amount=rankedParams(id,'150120')?.[3];
     if(amount===undefined){failed=true;warnings.push('Recorded Sparxie Thrill coefficient unavailable.');break;}
     const grant=advanceTeamResources(staged,{kind:'sparxieThrillGrant',unitId:id,eventId:'instant:'+JSON.stringify([instantId,id,'thrill']),amount},talents,ascended);
     if(grant.warnings.length){failed=true;warnings.push(...grant.warnings);break;}
     staged=grant.state;stagedResults.push(grant);
    }
    if(u.characterId==='1505'){
     const amount=rankedParams(id,'150520')?.[0],config=ranked.instantResourceProfiles?.[id];
     if(amount===undefined||!Number.isFinite(amount)||amount<0||!config||!Number.isFinite(config.maxEnergy)||config.maxEnergy<=0||!Number.isInteger(config.bangerDuration)||config.bangerDuration<1||config.bangerDuration>100){failed=true;warnings.push('Evanescia Instant requires ranked Banger gain, actual Max Energy and explicit Banger duration.');break;}
     const result=advanceTeamResources(staged,{kind:'bangerGrant',unitId:id,amount,duration:config.bangerDuration,maxEnergy:config.maxEnergy},talents,ascended);
     if(result.warnings.length){failed=true;warnings.push(...result.warnings);break;}
     staged=result.state;stagedResults.push(result);
     if(step.inlineFox&&result.actions.length){
      if(result.actions.some(a=>a.mechanicId!=='evanesciaFox'||a.unitId!==id)||executed.length+inlineExecuted.length+result.actions.length>limit){failed=true;warnings.push('Inline Fox action unsupported or budget exceeded.');break;}
      inlineResults.add(result);
      for(const action of result.actions){
       const fox=buildResourceAction({state:staged,unitId:id,mechanicId:'evanesciaFox',profiles:ranked.profiles,skills:ranked.skills,context:ascended,request:action});
       if(!fox?.events.length||fox.events.some(p=>validateActionPacket(p)||!p.isFollowUp||p.target!=='inspected'||p.source?.characterId!=='1505'||p.source.actionId!=='evanesciaFox')){failed=true;warnings.push('Inline Master Fox ranked damage unavailable.');break;}
       const talent=rankedParams(id,'150504');
       if(!talent||!Number.isFinite(talent[3])||talent[3]<0){failed=true;warnings.push('Inline Fox Energy coefficient unavailable.');break;}
       // Do not silently omit attack-linked effects that are not yet schedulable in this scope.
       if(stagedPearl.some(c=>c.recipientId===id)||staged.units.some(x=>x.characterId==='1502'&&x.resources.banger>0)){failed=true;warnings.push('Inline Fox requires unresolved Pearl or Great Boon triggers; Instant rolled back.');break;}
       for(const packet of fox.events)for(const targetId of targetIds!)emit(packet,targetId,packet.count);
       const effects=foxEffects(id,targetIds!);
       if(!effects){failed=true;warnings.push('Invalid Master Fox Vulnerability trace.');break;}
       hits.push(...effects);
       const energy=advanceTeamResources(staged,{kind:'evanesciaEnergyGain',unitId:id,amount:talent[3],maxEnergy:config.maxEnergy,duration:config.bangerDuration},talents,ascended);
       const attack=advanceTeamResources(energy.state,{kind:'attack',unitId:id},talents,ascended);
       if(energy.warnings.length||attack.warnings.length||energy.actions.length||attack.actions.length||energy.buffs.length||attack.buffs.length){failed=true;warnings.push('Inline Fox generated unresolved chained effects; Instant rolled back.',...energy.warnings,...attack.warnings);break;}
       staged=attack.state;stagedResults.push(energy,attack);inlineExecuted.push(action);
      }
      if(failed)break;
     }
    }
    if(u.characterId==='1513'&&u.control.waveflairEnhancedReady){
     staged={...staged,units:staged.units.map(x=>x.id===id?{...x,resources:{...x.resources,fervor:0},control:{...x.control,waveflairEnhancedReady:false}}:x)};
    }
   }
   if(step.randomTargets&&Object.keys(step.randomTargets).some(id=>!allocatedRandom.has(id))){failed=true;warnings.push('Random allocation supplied for unavailable participant.');}
   if(failed||shareCoefficient===undefined||!Number.isFinite(shareCoefficient)||shareCoefficient<0){if(!failed)warnings.push('Aha Instant final share coefficient unavailable.');continue;}
   const end=active?advanceTeamResources(staged,{kind:'ascendedInstantRefund',unitId:ahaUnitId!,instantId},talents,ascended):null;
   if(end?.warnings.length){warnings.push(...end.warnings);continue;}
   const completed=universal?{state:staged,actions:[],signals:[],buffs:[],warnings:[]}:advanceTeamResources(end?.state??staged,{kind:'ahaActionCompleted',unitId:ahaUnitId!},talents,ascended);
   if(completed.warnings.length){warnings.push(...completed.warnings);continue;}
   const previous=state;
   state=completed.state;pearlCharges=stagedPearl;timeline.push(...hits);
   // Publish only after the entire staged action succeeds. Regular MMR
   // readiness does not auto-cast; refund/completion buffs apply after hits.
   for(const result of [...stagedResults,...(end?[end]:[]),completed])publish(inlineResults.has(result)?{...result,actions:[]}:result,index,previous);
   for(const action of inlineExecuted){const ordinal=queue.nextOrdinal++;const entry={id:'secondary:'+ordinal,ordinal,step:index,action:{...action}};requests.push(entry);executed.push(entry);queue.executedIds.push(entry.id);}
   for(const id of stagedResets){
    if(lootStates[id])lootStates[id]={...lootStates[id],chance:1};
    else lootResetPending.add(id);
    if(state.skillPoints)state={...state,skillPoints:{...state.skillPoints,lootChance:{...state.skillPoints.lootChance,[id]:1}}};
   }
   if(persistent)closedInstantIds.add(instantId);
   instants.push({id:instantId,participants:ordered,points:consumed,ascended:active,shareCoefficient,enemyCount,enemyId,ahaUnitId});
   instantGroups.push({id:instantId,ahaUnitId,...(universal?{universal:true}:{}),enemyIds:targetIds??[],shareCoefficient,expectedHits,hitPlan,complete:!!targetIds&&!stagedResults.some(result=>result.actions.length>0&&!inlineResults.has(result))&&!end?.actions.length&&!completed.actions.length});
   // Fox requests from an Instant are dispatched only at an explicit later resource boundary.
   continue;
  }
  if(step.kind==='rankedAction'){
   let actionState=state;
   let activation:ReturnType<typeof advanceTeamResources>|undefined;
   if(step.mechanicId==='ahaUltimate'){
    const profile=ranked?.profiles[step.unitId],level=Number((profile?.traceLevels as Record<string,unknown>|undefined)?.['151103']);
    const params=Number.isInteger(level)&&level>=1?ranked?.skills['151103']?.params?.[level-1]:undefined;
    if(!profile||profile.characterId!=='1511'||!params){warnings.push('Recorded Aha Ultimate rank required for Faces activation.');continue;}
    activation=advanceTeamResources(state,{kind:'ahaUltimateActivated',unitId:step.unitId,params},talents,ascended);
    if(activation.warnings.length){warnings.push(...activation.warnings);continue;}
    actionState=activation.state;
   }
   const sequence=ranked?buildResourceAction({state:actionState,unitId:step.unitId,mechanicId:step.mechanicId,profiles:ranked.profiles,skills:ranked.skills,context:ascended,maxEnergy:step.maxEnergy}):null;
   if(!sequence?.events.length||!step.enemyId||sequence.events.some(packet=>validateActionPacket(packet)||packet.target!=='inspected')){warnings.push('Ranked action unavailable or requires explicit target allocation: '+step.mechanicId);continue;}
   let payment:ReturnType<typeof advanceTeamResources>|undefined;
   let basicStart:ReturnType<typeof advanceTeamResources>|undefined;
   const sw=state.units.find(u=>u.id===step.unitId&&u.characterId==='1506');
   if(sw&&(['sw999Basic','sw999Skill'].includes(step.mechanicId)&&sw.control.godmode||step.mechanicId==='sw999EnhancedBasic'&&!sw.control.godmode)){warnings.push('Silver Wolf action variant does not match Godmode.');continue;}
   if(sw&&step.mechanicId==='sw999EnhancedBasic'){
    const p=rankedParams(sw.id,'150604'),basicParams=rankedParams(sw.id,'150608');
    if(!p||!basicParams||!Number.isInteger(basicParams[4])||basicParams[4]<0||basicParams[4]>100||!step.actionId?.trim()){warnings.push('Enhanced Basic requires recorded Talent and action identity.');continue;}
    const config=step.swProgress;
    if(config&&(!state.skillPoints||!config.waveId.trim()||!validEnemies(config.enemyIds)||!config.enemyIds.includes(step.enemyId)||config.lootAfter.length!==basicParams[4]||config.lootAfter.some((n,i)=>!Number.isInteger(n)||n<1||n>basicParams[2]||i>0&&n<=config.lootAfter[i-1]))){warnings.push('Invalid explicit Enhanced Basic checkpoints or roster.');continue;}
    const progress=config?{bounceTotal:basicParams[2],nextBounce:0,lootAfter:[...config.lootAfter],lootResolved:0,waveId:config.waveId,waveIds:[config.waveId],enemyIds:[...config.enemyIds],interrupted:false,finalEmitted:false}:undefined;
    basicStart=advanceTeamResources(actionState,{kind:'silverWolfBasicStart',unitId:sw.id,actionId:step.actionId,freeCount:basicParams[4],progress},{...talents,[sw.id]:{characterId:'1506',params:p}},ascended);
    if(basicStart.warnings.length){warnings.push(...basicStart.warnings);continue;}
    actionState=basicStart.state;
   }
   if(state.skillPoints){
    const id=step.actionId,actor=state.units.find(u=>u.id===step.unitId);
    const basic=basicActions.has(step.mechanicId),paid=paidActions.has(step.mechanicId),free=freeAttacks.has(step.mechanicId);
    if(!id?.trim()||!actor||(!basic&&!paid&&!free)){warnings.push('Shared ranked action requires identity and supported SP rule: '+step.mechanicId);continue;}
    if(actor.characterId==='1506'&&((step.mechanicId==='sw999EnhancedBasic'&&!actor.control.godmode)||(['sw999Basic','sw999Skill'].includes(step.mechanicId)&&actor.control.godmode))){warnings.push('Silver Wolf action variant does not match Godmode.');continue;}
    if(persistent&&paid&&actionState.units.filter(u=>u.characterId==='1506'&&u.control.godmode&&u.resources.banger>0).length>1){warnings.push('Ambiguous active Silver Wolf zones.');continue;}
    const ahaTrace=step.mechanicId==='ahaSkill'?ranked?.profiles[actor.id]?.majorTraceParams?.['1511101']:undefined;
    if(ahaTrace&&(!Number.isInteger(ahaTrace[2])||ahaTrace[2]<0||sequence.events.length!==2)){
     warnings.push('Aha trace requires a valid Emanator element and SP refund.');continue;
    }
    payment=advanceTeamResources(actionState,{kind:'skillPointChange',unitId:actor.id,eventId:id,spend:paid?1:0,gain:basic?1:ahaTrace?.[2]??0},talents,ascended);
    if(payment.warnings.length){warnings.push(...payment.warnings);continue;}
   }
   // Stage all linked gains before publishing the attack. A missing rank,
   // ambiguous roster or failed grant must also undo the SP transaction.
   const rewards:ReturnType<typeof advanceTeamResources>[]=[];
   if(payment&&(step.mechanicId==='ahaBasic'||step.mechanicId==='ahaSkill')){
    const wish=advanceTeamResources(payment.state,{kind:'ahaActionCompleted',unitId:step.unitId},talents,ascended);
    if(wish.warnings.length){warnings.push(...wish.warnings);continue;}
    rewards.push(wish);
   }
   if(payment&&['tb8009Basic','tb8010Basic','tb8009Skill','tb8010Skill'].includes(step.mechanicId)){
    const form=step.mechanicId.slice(2,6),talent=rankedParams(step.unitId,form+'04');
    const actor=payment.state.units.find(u=>u.id===step.unitId)!;
    const cap=step.maxEnergy;
    if(!talent||![talent[0],talent[1]].every(n=>Number.isInteger(n)&&n>=0)||cap===undefined||!Number.isFinite(cap)||cap<=0||cap>100000||actor.resources.energy>cap){
     warnings.push('Trailblazer attack requires recorded Talent and actual Max Energy.');continue;
    }
    const points=advanceTeamResources(payment.state,{kind:'punchlineGain',unitId:step.unitId,amount:talent[1]},talents,ascended);
    if(points.warnings.length){warnings.push(...points.warnings);continue;}
    points.state= {...points.state,units:points.state.units.map(u=>u.id===step.unitId?{...u,resources:{...u.resources,energy:Math.min(cap,u.resources.energy+talent[0])}}:u)};
    rewards.push(points);
    if(step.mechanicId.endsWith('Skill')){
     const amount=rankedParams(step.unitId,form+'02')?.[1];
     if(amount===undefined||step.bangerDuration===undefined){warnings.push('Trailblazer Skill needs Banger amount and explicit duration.');continue;}
     const grant=advanceTeamResources(points.state,{kind:'bangerGrant',unitId:step.unitId,amount,duration:step.bangerDuration},talents,ascended);
     if(grant.warnings.length){warnings.push(...grant.warnings);continue;}
     rewards.push(grant);
    }
   }
   let speedBuff:ReplayStep|undefined;
   const waveSkill=step.mechanicId==='waveflairSkill';
   if(payment&&(waveSkill||step.mechanicId==='waveflairUltimate'||step.mechanicId==='sw999Skill')){
    const wolf=step.mechanicId==='sw999Skill';
    const params=rankedParams(step.unitId,wolf?'150602':waveSkill?'151302':'151303');
    const amount=params?.[wolf||waveSkill?1:2],fervor=params?.[waveSkill?2:1];
    if(amount===undefined||!Number.isInteger(amount)||amount<0||(!wolf&&!Number.isInteger(fervor))){
     warnings.push('Missing ranked action rewards: '+step.mechanicId);continue;
    }
    if(step.mechanicId==='waveflairUltimate'){
     if(!params||!Number.isFinite(params[3])||params[3]<0||!Number.isInteger(params[4])||params[4]<1||params[4]>100){
      warnings.push('Invalid Waveflair Ultimate speed buff.');continue;
     }
     const definition:EffectDefinition={id:'151303:speed',label:'Waveflair · Ultimate SPD',source:{kind:'character',id:'1513',characterId:'1513',abilityId:'151303'},trigger:'status_applied',recipient:'allies',channel:{kind:'stat',stat:'SPD%'},formula:{kind:'constant',value:params[3]*100},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:params[4],clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
     speedBuff={kind:'activate',definition,input:{sourceUnitId:step.unitId,sourceCharacterId:'1513',targetUnitId:step.unitId,targetSide:'ally',event:'status_applied'}};
    }
    const reward=advanceTeamResources(payment.state,wolf?{kind:'punchlineGain',unitId:step.unitId,amount}:
     {kind:'waveflairActionGain',unitId:step.unitId,amount,fervor:fervor!},talents,ascended);
    if(reward.warnings.length){warnings.push(...reward.warnings);continue;}
    rewards.push(reward);
   }
   if(payment&&(step.mechanicId==='sparxieUltimate'||step.mechanicId==='yaoBasic'||step.mechanicId==='evanesciaSkill')){
    const sparxie=step.mechanicId==='sparxieUltimate';
    const base=sparxie?rankedParams(step.unitId,'150103')?.[0]:step.mechanicId==='yaoBasic'?rankedParams(step.unitId,'150202')?.[2]:rankedParams(step.unitId,'150502')?.[3];
    if(base===undefined||!Number.isInteger(base)||base<0){warnings.push('Recorded Punchline coefficient unavailable: '+step.mechanicId);continue;}
    let amount=base,thrill=0;
    const persona=sparxie?ranked?.profiles[step.unitId]?.majorTraceParams?.['1501102']:undefined;
    if(persona){
     const roster=state.units.map(u=>ranked?.profiles[u.id]);
     if(roster.some((p,i)=>!p||p.id!==state.units[i].id||p.characterId!==state.units[i].characterId||!p.path)){
      warnings.push('Persona Kaleidoscope requires a fully linked team.');continue;
     }
     const tier=Math.min(3,roster.filter(p=>p?.path.toLowerCase()==='elation').length)-1;
     if(tier<0||![persona[tier],persona[tier+3]].every(n=>Number.isInteger(n)&&n>=0)){
      warnings.push('Invalid Persona Kaleidoscope rewards.');continue;
     }
     amount+=persona[tier];thrill=persona[tier+3];
    }
    const points=advanceTeamResources(payment.state,{kind:'punchlineGain',unitId:step.unitId,amount},talents,ascended);
    if(points.warnings.length){warnings.push(...points.warnings);continue;}
    rewards.push(points);
    if(thrill){
     const grant=advanceTeamResources(points.state,{kind:'sparxieThrillGrant',unitId:step.unitId,eventId:'ultimate:'+JSON.stringify([step.actionId,step.unitId,'thrill']),amount:thrill},talents,ascended);
     if(grant.warnings.length){warnings.push(...grant.warnings);continue;}
     rewards.push(grant);
    }
   }
   if(activation){const previous=state;state=activation.state;if(activation.facesTransition){facesTransitions.push({step:index,transition:activation.facesTransition});syncFaces(state,previous);}}
   if(basicStart&&!payment){const previous=state;state=basicStart.state;publish(basicStart,index,previous);}
   if(payment){const previous=state;state=payment.state;publish(payment,index,previous);recordAction(index,step.actionId!,step.unitId,step.mechanicId,true,basicStart?[]:[step.enemyId]);}
   const publishRewards=()=>{
    for(const reward of rewards){const previous=state;state=reward.state;publish(reward,index,previous);}
   };
   const beforeDamage=step.mechanicId==='sparxieUltimate'||step.mechanicId==='sw999Skill';
   if(beforeDamage)publishRewards();
   if(basicStart&&step.swProgress)continue;
   for(const packet of sequence.events){
    const actor=packet.attackerUnitId??step.unitId;
    timeline.push({kind:'hit',packet:{...packet,attackerUnitId:actor},attackerId:actor,enemyId:step.enemyId});
   }
   if(!beforeDamage)publishRewards();
   if(speedBuff)timeline.push(speedBuff);
   continue;
  }
  if(step.kind==='loot'){
   const unit=state.units.find(u=>u.id===step.unitId&&u.characterId==='1506');
   if(!unit){warnings.push('Loot Box requires an owned Silver Wolf profile.');continue;}
   const shared=state.skillPoints;
   const free=step.freeBasicId!==undefined,history=unit.silverWolfLifecycle;
   const queued=persistent&&!free?pending[0]:undefined;
   if(persistent&&!free&&(!queued||queued.id!==step.secondaryId||queued.action.mechanicId!=='sw999PaidLoot'||queued.action.unitId!==unit.id||queued.action.transactionId!==step.spEventId||executed.length>=limit||!step.damage)){warnings.push('Paid Loot requires matching queued expenditure opportunity, ranked damage and execution budget.');continue;}
   const freeIds=state.units.flatMap(u=>u.silverWolfLifecycle?.freeAttemptIds??[]);
   if(free&&(!shared||step.spEventId||!step.attemptId?.trim()||lootAttemptIds.has(step.attemptId)||freeIds.includes(step.attemptId)||!unit.control.godmode||history?.pendingBasic!==step.freeBasicId||!Number.isInteger(history?.freeRemaining)||history!.freeRemaining!<=0||step.resetChance)){warnings.push('Free Loot requires matching unfinished Basic, remaining opportunity, shared ledger and unique attempt.');continue;}
   if(free&&persistent&&pending.some(e=>e.action.mechanicId==='sw999WaveTurn'&&e.action.unitId===unit.id)){warnings.push('Acknowledge wave continuation before free Loot.');continue;}
   if(free&&history?.progress&&(history.progress.interrupted||history.progress.nextBounce!==history.progress.lootAfter[history.progress.lootResolved]||step.enemyCount!==history.progress.enemyIds.length)){warnings.push('Free Loot requires the next staged bounce checkpoint and current enemy roster.');continue;}
   if(!free&&step.attemptId&&freeIds.includes(step.attemptId)){warnings.push('Duplicate Loot attempt identity.');continue;}
   const credit=step.spEventId&&shared&&Object.prototype.hasOwnProperty.call(shared.transactions,step.spEventId)?shared.transactions[step.spEventId]:undefined;
   if(shared&&!free&&credit&&credit.paidLoot!==undefined&&(!persistent||credit.paidLoot?.ownerId!==unit.id)){
    warnings.push('Explicit expenditure requires its original eligible paid Loot queue.');continue;
   }
   if(shared&&!free&&(!step.spEventId||!step.attemptId?.trim()||lootAttemptIds.has(step.attemptId)||!credit||(consumedLootCredits.get(step.spEventId)??0)>=credit.spent+credit.thrillSpent)){warnings.push('Shared Loot attempt requires unused paid Skill Point credit and unique attempt identity.');continue;}
   if(shared){
    // Validate imported ledger history even for failed probability rolls / zero refunds.
    const check=advanceTeamResources(state,{kind:'fixedPunchlineAction',points:0},talents,ascended);
    if(check.warnings.length){warnings.push(...check.warnings);continue;}
    if(!unit.control.godmode||(!free&&unit.resources.banger<=0)){warnings.push('Paid Loot credit requires active Godmode and Certified Banger.');continue;}
    if(step.resetChance){warnings.push('Shared Loot chance reset requires a recorded action boundary.');continue;}
   }
   const previous=lootStates[unit.id]??{chance:lootResetPending.has(unit.id)?1:step.startingChance,skillPoints:step.startingSkillPoints};
   const rankedLoot=free||step.damage?rankedParams(unit.id,'150603'):undefined;
   if((free||step.damage)&&!rankedLoot){warnings.push('Free Loot requires recorded Ultimate coefficients.');continue;}
   if(step.damage&&(!shared||!step.attemptId?.trim()||!validEnemies(step.damage.enemyIds)||step.damage.enemyIds.length!==step.enemyCount||ranked?.profiles[unit.id]?.id!==unit.id||ranked.profiles[unit.id].characterId!=='1506'||(free&&history?.progress&&step.damage.enemyIds.some(id=>!history.progress!.enemyIds.includes(id))))){warnings.push('Ranked Loot damage requires shared ledger, linked profile and explicit enemy roster.');continue;}
   const result=evaluateLootSequence({state:{...previous,skillPoints:shared?.balance??previous.skillPoints,punchline:state.punchline},params:rankedLoot??step.params,godmode:unit.control.godmode,banger:unit.resources.banger>0,enemyCount:step.enemyCount,skillPointCap:shared?.cap??step.skillPointCap,attempts:[step.attempt],resetChance:step.resetChance,prepaid:!!shared,guaranteed:free,deriveSword:!!step.damage});
   warnings.push(...result.warnings);
   if(!result.rows.length)continue;
   const row=result.rows[0];
   let damageGroup:LootDamageGroup|undefined;
   if(step.damage&&row.triggered){
    const p=rankedParams(unit.id,'150604'),level=Number((ranked?.profiles[unit.id]?.traceLevels as Record<string,unknown>|undefined)?.['150603']);
    if(!p||![p[3],p[5]].every(v=>Number.isFinite(v)&&v>=0)||!Number.isInteger(level)||level<1||level>100||row.coefficient===undefined){warnings.push('Ranked Loot damage requires Talent MMR and Ultimate rank.');continue;}
    const overflow=state.ascended?ascended?.params['1506']?.[0]:p[1];
    if(!Number.isFinite(p[0])||p[0]<=0||overflow===undefined||!Number.isFinite(overflow)||overflow<0||unit.resources.mmr>p[0]+overflow){warnings.push('Ranked Loot MMR exceeds recorded active cap or cap unavailable.');continue;}
    let hp=step.damage.postHitHp;
    const packet:ActionPacket={label:'Top Loot Box · split Elation',kind:'elation',coefficient:row.coefficient,count:1,element:'Imaginary',scalingStat:'none',target:'inspected',usingBanger:true,pointsOverride:unit.resources.banger,attackerUnitId:unit.id,critOverflowPoints:unit.resources.mmr,critPerPoint:p[3]*100,critDamagePerOverflow:p[5]*100,source:{characterId:'1506',formId:'1506',abilityId:'150603',actionId:'sw999Loot',level}};
    if(validateActionPacket(packet)){warnings.push('Invalid ranked Loot damage packet.');continue;}
    const candidate:LootDamageGroup={id:step.attemptId!,unitId:unit.id,hitPlan:step.damage.enemyIds.map(enemyId=>({enemyId,packet:{...packet,source:packet.source?{...packet.source}:undefined}}))};
    if(row.reward==='sword'&&!hp&&ranked?.resolveSwordHp)hp=ranked.resolveSwordHp(timeline,instantGroups,lootGroups,candidate);
    if(row.reward==='sword'&&(!hp||Object.keys(hp).length!==step.damage.enemyIds.length||step.damage.enemyIds.some(id=>!Object.prototype.hasOwnProperty.call(hp,id)||!Number.isFinite(hp[id])||hp[id]<0)||!step.damage.enemyIds.some(id=>hp[id]>0))){warnings.push('Sword requires resolved post-Loot HP for all enemies and a surviving target.');continue;}
    damageGroup={...candidate,...(row.reward==='sword'?{swordCoefficient:rankedLoot![4]*100,postHitHp:{...hp}}:{})};
   }
   if(shared){
    let staged=state;
    const outcomes:ReturnType<typeof advanceTeamResources>[]=[];
    if(row.skillPointsRecovered){
     const refund=advanceTeamResources(staged,{kind:'skillPointChange',unitId:unit.id,eventId:'loot:'+step.attemptId,spend:0,gain:row.skillPointsRecovered},talents,ascended);
     if(refund.warnings.length){warnings.push(...refund.warnings);continue;}
     staged=refund.state;outcomes.push(refund);
    }
    if(row.punchlineGained){
     const gain=advanceTeamResources(staged,{kind:'punchlineGain',unitId:unit.id,amount:row.punchlineGained},talents,ascended);
     if(gain.warnings.length){warnings.push(...gain.warnings);continue;}
     staged=gain.state;outcomes.push(gain);
    }
    const before=state;
    state={...staged,skillPoints:{...staged.skillPoints!,...(!free?{lootCredits:{...staged.skillPoints!.lootCredits,[step.attemptId!]:{transactionId:step.spEventId!,unitId:unit.id}}}:{}),lootChance:{...staged.skillPoints!.lootChance,[unit.id]:result.state.chance}}};
    if(damageGroup){lootGroups.push(damageGroup);for(const hit of damageGroup.hitPlan)timeline.push({kind:'hit',packet:{...hit.packet,source:hit.packet.source?{...hit.packet.source}:undefined},attackerId:unit.id,enemyId:hit.enemyId,lootId:damageGroup.id});}
    for(const outcome of outcomes)publish(outcome,index,before);
    lootAttemptIds.add(step.attemptId!);
    if(free){state={...state,units:state.units.map(u=>u.id===unit.id?{...u,silverWolfLifecycle:{...u.silverWolfLifecycle!,freeRemaining:u.silverWolfLifecycle!.freeRemaining!-1,...(u.silverWolfLifecycle!.progress?{progress:{...u.silverWolfLifecycle!.progress,lootResolved:u.silverWolfLifecycle!.progress.lootResolved+1}}:{}),freeAttemptIds:[...(u.silverWolfLifecycle!.freeAttemptIds??[]),step.attemptId!]}}:u)};}
    else consumedLootCredits.set(step.spEventId!,(consumedLootCredits.get(step.spEventId!)??0)+1);
   }else if(row.punchlineGained){const before=state.punchline;process({kind:'punchlineGain',unitId:unit.id,amount:row.punchlineGained},index);if(state.punchline!==before+row.punchlineGained)warnings.push('Loot reward ledger mismatch; replay incomplete.');}
   lootResetPending.delete(unit.id);
   lootStates[unit.id]={chance:result.state.chance,skillPoints:state.skillPoints?.balance??result.state.skillPoints};
   lootRows.push({step:index,unitId:unit.id,row,...lootStates[unit.id]});
   if(queued){pending.shift();queue.executedIds.push(queued.id);executed.push(queued);}
   continue;
  }
  if(step.kind!=='resource'){
   if(step.kind==='turn'&&(step.event==='turn_end'||step.event==='turn_start')&&state.units.some(u=>u.id===step.unitId)){warnings.push('Use resource turnStarted/turnEnded for allied turn boundaries.');continue;}
   timeline.push(step);continue;
  }
  if(['waveflairActionGain','silverWolfTraceMMR','silverWolfGodmodeEnter','silverWolfBasicStart','silverWolfBasicComplete'].includes(step.event.kind)){warnings.push('Use the matching ranked action or lifecycle boundary.');continue;}
  let event=step.event;
  if(event.kind==='bangerGrant'&&event.duration!==null){
   const profile=ranked?.profiles[event.unitId];
   const felicity=profile?.characterId==='1502'?profile.majorTraceParams?.['1502103']:undefined;
   if(felicity){
    if(!Number.isInteger(event.duration)||event.duration<1||!Number.isInteger(felicity[1])||felicity[1]<0){
     warnings.push('Invalid Felicity Ensemble duration.');continue;
    }
    event={...event,duration:event.duration+felicity[1]};
   }
  }
  if(persistent){
   const origin=step.originId;
   if(origin!==undefined&&(!validId(origin)||origin.startsWith('wave-extension:')||originIds.has(origin))){warnings.push('Invalid or duplicate originating resource boundary.');continue;}
   if(turnHistory.length&&(event.kind==='turnStarted'||event.kind==='turnEnded')){warnings.push('Use tracked combatTurn boundaries once turn history exists.');continue;}
   if(event.kind==='skillPointChange'&&event.spend>0&&!origin){warnings.push('Explicit raw expenditure requires originating boundary identity.');continue;}
   if(event.kind==='attack'&&attackRecords.some(a=>!a.completed&&a.unitId===event.unitId)){warnings.push('Use recorded attackCompleted rather than raw attack for pending ranked attack.');continue;}
   const before=state,result=advanceTeamResources(state,event,talents,ascended);
   if(result.warnings.length){warnings.push(...result.warnings);continue;}
   if(event.kind==='skillPointChange'&&event.spend>0&&result.state.units.filter(u=>u.characterId==='1506'&&u.control.godmode&&u.resources.banger>0).length>1){warnings.push('Ambiguous active Silver Wolf zones; expenditure rolled back.');continue;}
   state=result.state;if(origin!==undefined)originIds.add(origin);publish(result,index,before,event);
   if(event.kind==='skillPointChange'&&event.spend>0)recordAction(index,event.eventId,event.unitId,'rawExpenditure',false);
  }else{process(event,index);drain(index,100);}

 }
 snapshotQueue();
 if(persistent&&historyValid&&!paidQueueMatches(state,pending))warnings.push('Paid Loot reservations do not reconcile with expenditure.');
 const replay=replayActionEffects(timeline,initialEffects);
 if(state.skillPoints)for(const id of Object.keys(lootStates))lootStates[id]={...lootStates[id],skillPoints:state.skillPoints.balance};
 return {state,timeline,godmodeTransitions,waveTransitions,actionSpRecords,requests,executed,signals,facesTransitions,instants,instantGroups,lootGroups,lootRows,lootStates,lootResetPending:[...lootResetPending],pearlCharges,secondaryQueue:persistent?state.secondaryQueue:undefined,pendingActions:persistent?[...pending]:requests.filter(r=>!executed.includes(r)),complete:warnings.length===0&&replay.diagnostics.length===0&&!state.units.some(u=>u.silverWolfLifecycle?.pendingBasic)&&(persistent?pending.length===0&&!attackRecords.some(a=>!a.completed):(!dispatch||executed.length===requests.length))&&!requests.some(r=>steps[r.step]?.kind==='ahaInstant'&&!executed.includes(r)),warnings:[...warnings,...replay.diagnostics],replay};
}
