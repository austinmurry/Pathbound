/** Owned-profile combat orchestration. A bounded replay evaluator with optional projected HP application, not a turn scheduler.
 * The caller supplies already calculated owned profiles (Build Studio contract), not manual
 * combat totals. Scenario-specific enemy effects and turn effects must be supplied separately.
 */
import {replayResourceEffects,type ResourceReplayStep,type ResourceDispatchProfile,type RankedReplayContext} from './resourceReplay';
import {createRankedResourceDispatcher} from './resourceActionBuilder';
import {advanceTeamResources,type TeamResourceState,type ResourceTalent,type AscendedResourceContext} from './elationResources';
import {evaluateMechanicSequence,type SequenceResult} from './mechanicSimulator';
import {DEFAULT_MECHANIC_SETTINGS,type TeammateProfile} from './mechanicSequences';
import type {GameData} from './hsrStats';
import type {DamageScenario,DamageEffect,DamageStat} from './damagePreview';
import type {ActiveEffect,ReplayStep,InstantDamageGroup,LootDamageGroup} from './combatAdapter';
import {validateEnemyHealth,applyEvaluatedDamage,type EnemyHealthLedger,type DamageReceipt} from './enemyHealth';
type EnemyProfile=DamageScenario & {resByElement?:Partial<Record<DamageScenario['element'],number>>};
export type OwnedCombatInput={
 initial:TeamResourceState;steps:readonly ResourceReplayStep[];
 health?:{ledger:EnemyHealthLedger;batchId:string};
 /** Explicit assertion: static profiles exclude effects replayed dynamically. */
 profileBasis?:'static';
 profiles:Readonly<Record<string,TeammateProfile>>;
 catalogue:Pick<GameData,'characters'|'character_skills'>;
 enemies:Readonly<Record<string,EnemyProfile>>;
 dispatchProfiles?:Readonly<Record<string,ResourceDispatchProfile>>;
 instantResourceProfiles?:RankedReplayContext['instantResourceProfiles'];
 initialEffects?:readonly ActiveEffect[];
 enemyEffectsById?:Readonly<Record<string,readonly DamageEffect[]>>;
 ascended?:AscendedResourceContext;maxActions?:number;
 instantCritOutcomes?:Readonly<Record<string,readonly boolean[]>>;
 lootCritOutcomes?:Readonly<Record<string,readonly boolean[]>>;
};
export type OwnedCombatResult={status:'invalid'|'incomplete'|'complete';state:TeamResourceState;warnings:string[];replay?:ReturnType<typeof replayResourceEffects>;damage?:SequenceResult;health?:EnemyHealthLedger;damageReceipts?:DamageReceipt[];activeEffects?:ActiveEffect[]};
const elements=['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'];
const validId=(id:string)=>typeof id==='string'&&id.trim().length>0&&id.length<=256&&!['__proto__','constructor','prototype'].includes(id);
const own=(o:object,key:string)=>Object.prototype.hasOwnProperty.call(o,key);
const finiteStats=(stats:readonly DamageStat[])=>Array.isArray(stats)&&new Set(stats.map(s=>s.stat)).size===stats.length&&stats.every(s=>typeof s.stat==='string'&&s.stat.trim()&&Number.isFinite(s.value));
const validEffect=(e:DamageEffect)=>['dmgBonus','defReduction','defIgnore','resPen','vulnerability'].includes(e.kind)&&Number.isFinite(e.value)&&Math.abs(e.value)<=10000;
const talentIds:Readonly<Record<string,string>>={'1505':'150504','1506':'150604','1503':'150304','1511':'151104','1513':'151304','1502':'150204','1501':'150104'};
export function resolveOwnedCombatProfiles(input:OwnedCombatInput){
 const warnings:string[]=[],profiles:Record<string,TeammateProfile>={},talents:Record<string,ResourceTalent>={};
 const ids=input.initial.units.map(u=>u.id);
 if(!ids.length||ids.length>4||new Set(ids).size!==ids.length||ids.some(id=>!validId(id)))warnings.push('Owned combat requires one to four unique owned unit IDs.');
 if(Object.keys(input.profiles).some(id=>!ids.includes(id)))warnings.push('Combat profiles contain units outside the selected roster.');
 for(const u of input.initial.units){
  const p=own(input.profiles,u.id)?input.profiles[u.id]:undefined;
  const c=own(input.catalogue.characters,u.characterId)?input.catalogue.characters[u.characterId]:undefined;
  if(!p||!c||p.id!==u.id||p.characterId!==u.characterId||c.id!==u.characterId||!p.path||p.path!==c.path||p.element!==(c.element==='Thunder'?'Lightning':c.element)||!elements.includes(p.element)||!Number.isInteger(p.level)||p.level<1||p.level>80){warnings.push('Missing or mismatched owned profile: '+u.id);continue;}
  if(!finiteStats(p.stats)||!finiteStats(p.baseStats)||!['ATK','HP','DEF','CRIT Rate','CRIT DMG'].every(stat=>p.stats.some(s=>s.stat===stat&&s.value>=0))||(p.path.toLowerCase()==='elation'&&!p.stats.some(s=>s.stat==='Elation'))||!p.damageEffects.every(e=>validEffect(e)&&e.target==='self')||!Number.isFinite(p.settings.merrymakeBonus)){
   warnings.push('Incomplete or ambiguous owned combat stats/effects: '+u.id);continue;
  }
  if(!p.traceLevels||typeof p.traceLevels!=='object'||Array.isArray(p.traceLevels)){warnings.push('Missing owned trace ranks: '+u.id);continue;}
  const ranks=p.traceLevels as Record<string,unknown>;
  const talentId=talentIds[u.characterId];
  if(talentId){
   const level=Number(ranks[talentId]),params=input.catalogue.character_skills[talentId]?.params?.[level-1];
   if(!Number.isInteger(level)||level<1||!params?.length||!params.every(Number.isFinite)){warnings.push('Missing recorded resource Talent rank: '+u.id);continue;}
   talents[u.id]={characterId:u.characterId,params:[...params]};
  }
  profiles[u.id]={...p,stats:p.stats.map(s=>({...s})),baseStats:p.baseStats.map(s=>({...s})),traceLevels:{...ranks},majorTraceParams:Object.fromEntries(Object.entries(p.majorTraceParams).map(([id,v])=>[id,[...v]])),damageEffects:p.damageEffects.map(e=>({...e})),settings:{...p.settings}};
 }
 return {profiles,talents,warnings};
}
// Check the whole request before per-boundary filtering, including histories
// with no damage groups. A misspelled ID must never select expected damage.
function outcomeWarnings(input:Pick<OwnedCombatInput,'instantCritOutcomes'|'lootCritOutcomes'>,instantIds:Set<string>,lootIds:Set<string>){
 const warnings:string[]=[];
 for(const [label,values,ids] of [['Instant',input.instantCritOutcomes,instantIds],['Loot',input.lootCritOutcomes,lootIds]] as const){
  for(const [id,outcomes] of Object.entries(values??{})){
   if(!ids.has(id)||!Array.isArray(outcomes)||!outcomes.every(v=>typeof v==='boolean'))warnings.push('Unmatched or invalid '+label+' crit outcomes: '+id);
  }
 }
 return warnings;
}
export function evaluateOwnedCombat(input:OwnedCombatInput):OwnedCombatResult{
 return evaluateBoundary(input,0);
}
function evaluateBoundary(input:OwnedCombatInput,priorActions:number):OwnedCombatResult{
 const {profiles,talents,warnings}=resolveOwnedCombatProfiles(input);
 const enemyIds=Object.keys(input.enemies);
 if(!enemyIds.length||enemyIds.length>5||enemyIds.some(id=>!validId(id)||input.initial.units.some(u=>u.id===id)))warnings.push('Provide one to five distinct enemy identities.');
 for(const [id,e] of Object.entries(input.enemies)){
  if(!Number.isInteger(e.enemyLevel)||e.enemyLevel<1||e.enemyLevel>200||![e.enemyRes,e.defReduction,e.defIgnore,e.resPen,e.vulnerability,e.dmgBonus].every(Number.isFinite)||typeof e.broken!=='boolean'||e.resByElement&&Object.entries(e.resByElement).some(([key,value])=>!elements.includes(key)||!Number.isFinite(value)))warnings.push('Invalid enemy profile: '+id);
 }
 for(const [id,es] of Object.entries(input.enemyEffectsById??{}))if(!own(input.enemies,id)||es.some(e=>!validEffect(e)||e.target!=='enemy'))warnings.push('Invalid enemy-scoped modifiers: '+id);
 for(const [id,p] of Object.entries(input.dispatchProfiles??{}))if(!own(profiles,id)||profiles[id].characterId!==p.characterId||!own(input.enemies,p.enemyId))warnings.push('Invalid secondary dispatch profile: '+id);
 for(const id of Object.keys(input.instantResourceProfiles??{}))if(!own(profiles,id))warnings.push('Invalid Instant resource profile: '+id);
 if(input.maxActions!==undefined&&(!Number.isInteger(input.maxActions)||input.maxActions<1||input.maxActions>100))warnings.push('Invalid secondary execution budget.');
 if(input.profileBasis!==undefined&&input.profileBasis!=='static')warnings.push('Unsupported profile basis.');
 if(!input.initial.skillPoints)warnings.push('Unified owned combat requires shared Skill Point ledger.');
 // Caller cannot inject arbitrary hit packets or manual damage totals into this owned route.
 for(const step of input.steps){
  if(step.kind==='hit'||step.kind==='stats'||step.kind==='pearlNextAttack'||step.kind==='extendRecipientBuffs')warnings.push('Unsupported manual combat boundary: '+step.kind);
  if(step.kind==='resource'&&!step.originId)warnings.push('Owned combat resource boundaries require origin identities.');
  if(step.kind==='loot'&&!step.damage)warnings.push('Owned combat Loot requires ranked damage allocation.');
  if(step.kind==='rankedAction'&&!step.actionId)warnings.push('Owned combat ranked actions require identity.');
 }
 if(input.health){warnings.push(...validateEnemyHealth(input.health.ledger,enemyIds));if(!validId(input.health.batchId)||input.health.ledger.batchIds.includes(input.health.batchId))warnings.push('Invalid or previously applied damage batch.');}
 if(warnings.length)return {status:'invalid',state:input.initial,warnings,health:input.health?.ledger};
 const initialCheck=advanceTeamResources(input.initial,{kind:'fixedPunchlineAction',points:0},talents,input.ascended);
 if(initialCheck.warnings.length)return {status:'invalid',state:input.initial,warnings:initialCheck.warnings,health:input.health?.ledger};
 const dispatch=createRankedResourceDispatcher({profiles,dispatchProfiles:input.dispatchProfiles??{},skills:input.catalogue.character_skills,context:input.ascended,maxActions:input.maxActions,queueMode:'explicit'});
 dispatch.priorActions=priorActions;
 const attackerProfiles=Object.fromEntries(Object.entries(profiles).map(([id,p])=>[id,{...p,merrymakeBonus:p.settings.merrymakeBonus}]));
 const evaluate=(timeline:readonly ReplayStep[],instantGroups:readonly InstantDamageGroup[],lootGroups:readonly LootDamageGroup[],complete:boolean)=>evaluateMechanicSequence({sequence:{title:'Owned team combat',events:[],notes:[]},stats:[],enemy:input.enemies[enemyIds[0]],settings:DEFAULT_MECHANIC_SETTINGS,timeline,initialEffects:input.initialEffects,attackerProfiles,enemyProfiles:input.enemies,enemyEffectsById:input.enemyEffectsById,resourceReplayComplete:complete,instantGroups,lootGroups,instantCritOutcomes:input.instantCritOutcomes&&Object.fromEntries(instantGroups.filter(g=>own(input.instantCritOutcomes!,g.id)).map(g=>[g.id,input.instantCritOutcomes![g.id]])),lootCritOutcomes:input.lootCritOutcomes&&Object.fromEntries(lootGroups.filter(g=>own(input.lootCritOutcomes!,g.id)).map(g=>[g.id,input.lootCritOutcomes![g.id]]))});
 const resolveSwordHp:RankedReplayContext['resolveSwordHp']=input.health?(prefix,instants,loot,candidate)=>{
  const hits:ReplayStep[]=candidate.hitPlan.map(h=>({kind:'hit',packet:h.packet,attackerId:candidate.unitId,enemyId:h.enemyId,lootId:candidate.id}));
  const groups=[...loot,candidate];
  const damage=evaluate([...prefix,...hits],instants,groups,true);
  const applied=applyEvaluatedDamage({ledger:input.health!.ledger,batchId:input.health!.batchId,damage,lootGroups:groups});
  if(!applied.complete)return undefined;
  return Object.fromEntries(candidate.hitPlan.map(h=>[h.enemyId,applied.ledger.enemies[h.enemyId].hp]));
 }:undefined;
 const replay=replayResourceEffects(input.initial,input.steps,talents,input.initialEffects??[],dispatch,input.ascended,{profiles,skills:input.catalogue.character_skills,instantResourceProfiles:input.instantResourceProfiles,resolveSwordHp});
 const hits=replay.replay.hits;
 const routingWarnings=hits.flatMap(h=>!own(profiles,h.attackerId)||!own(input.enemies,h.enemyId)?['Unresolved owned attacker or enemy: '+h.attackerId+'/'+h.enemyId]:input.enemies[h.enemyId].resByElement&&!Number.isFinite(input.enemies[h.enemyId].resByElement?.[h.packet.element])?['Missing elemental resistance: '+h.enemyId+'/'+h.packet.element]:[]);
 const damage=evaluateMechanicSequence({sequence:{title:'Owned team combat',events:[],notes:[]},stats:[],enemy:input.enemies[enemyIds[0]],settings:DEFAULT_MECHANIC_SETTINGS,timeline:replay.timeline,initialEffects:input.initialEffects,attackerProfiles,enemyProfiles:input.enemies,enemyEffectsById:input.enemyEffectsById,resourceReplayComplete:replay.complete&&!routingWarnings.length,instantGroups:replay.instantGroups,lootGroups:replay.lootGroups,instantCritOutcomes:input.instantCritOutcomes,lootCritOutcomes:input.lootCritOutcomes});
 const outcomeErrors=outcomeWarnings(input,new Set(replay.instantGroups.map(g=>g.id)),new Set(replay.lootGroups.map(g=>g.id)));
 const problems=[...outcomeErrors,...replay.warnings,...routingWarnings,...damage.diagnostics.map(d=>d.label+': '+d.reason)];
 let complete=replay.complete&&!problems.length&&damage.instantTallies?.every(t=>t.complete)!==false&&damage.lootTallies?.every(t=>t.complete)!==false;
 if(!complete&&!problems.length)problems.push('Unresolved queue, attack, or scoped damage boundary.');
 let health=input.health?.ledger,damageReceipts:DamageReceipt[]|undefined;
 if(complete&&input.health){const applied=applyEvaluatedDamage({ledger:input.health.ledger,batchId:input.health.batchId,damage,lootGroups:replay.lootGroups});complete=applied.complete;problems.push(...applied.warnings);health=applied.ledger;damageReceipts=applied.receipts;}
 // No authoritative state commit on incomplete evaluation; staged replay remains available for inspection.
 return {status:complete?'complete':'incomplete',state:complete?replay.state:input.initial,warnings:[...new Set(problems)],replay,damage,health,damageReceipts,activeEffects:complete?damage.activeEffects:[...(input.initialEffects??[])]};
}

export type OwnedActionBoundary={id:string;steps:readonly ResourceReplayStep[]};
export function executeOwnedActionBoundaries(input:Omit<OwnedCombatInput,'steps'|'health'> & {ledger:EnemyHealthLedger;boundaries:readonly OwnedActionBoundary[]}){
 let state=input.initial,health=input.ledger,effects=[...(input.initialEffects??[])];
 const results:OwnedCombatResult[]=[];
 let priorActions=0;
 const ids=input.boundaries.map(b=>b.id);
 const reject=(warnings:string[])=>({status:'incomplete' as const,state:input.initial,health:input.ledger,activeEffects:[...(input.initialEffects??[])],results,warnings});
 if(input.profileBasis!=='static')return reject(['Action boundary execution requires explicit static profile basis.']);
 if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!validId(id)||health.batchIds.includes(id)))return reject(['Invalid or duplicate action boundary identity.']);
 const steps=input.boundaries.flatMap(b=>b.steps);
 const errors=outcomeWarnings(input,new Set(steps.flatMap(s=>s.kind==='ahaInstant'?[s.instantId]:[])),new Set(steps.flatMap(s=>s.kind==='loot'&&s.attemptId?[s.attemptId]:[])));
 if(errors.length)return reject(errors);
 for(const boundary of input.boundaries){
  const instantIds=new Set(boundary.steps.flatMap(s=>s.kind==='ahaInstant'?[s.instantId]:[])),lootIds=new Set(boundary.steps.flatMap(s=>s.kind==='loot'&&s.attemptId?[s.attemptId]:[]));
  const result=evaluateBoundary({...input,initial:state,initialEffects:effects,steps:boundary.steps,health:{ledger:health,batchId:boundary.id},instantCritOutcomes:input.instantCritOutcomes&&Object.fromEntries(Object.entries(input.instantCritOutcomes).filter(([id])=>instantIds.has(id))),lootCritOutcomes:input.lootCritOutcomes&&Object.fromEntries(Object.entries(input.lootCritOutcomes).filter(([id])=>lootIds.has(id)))},priorActions);
  results.push(result);
  if(result.status!=='complete'||!result.health)return reject(result.warnings);
  priorActions+=result.replay?.executed.length??0;
  state=result.state;health=result.health;effects=result.activeEffects??[];
 }
 return {status:'complete' as const,state,health,activeEffects:effects,results,warnings:[] as string[]};
}
