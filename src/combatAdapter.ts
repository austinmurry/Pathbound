/**
 * Shared, deterministic combat-effect adapter. All percentages are displayed
 * percentage points. Definitions are audited code, never parsed from prose.
 * Scenario mode supplies already-active conditions; event mode is an explicit
 * replay, not a scheduler. No state is persisted to a game account.
 */
import type {RuleStat} from './effectRules';
import type {DamageEffectKind} from './damagePreview';
export type EffectSource={kind:'character'|'trace'|'eidolon'|'light_cone'|'relic'|'manual';id:string;characterId?:string;formId?:string;abilityId?:string;rank?:number};
export type Trigger='scenario'|'battle_start'|'turn_start'|'turn_end'|'attack'|'hit'|'skill'|'ultimate'|'follow_up'|'dot_tick'|'defeat'|'damage_taken'|'status_applied';
export type Recipient='self'|'allies'|'other_allies'|'enemy';
export type Channel={kind:'stat';stat:RuleStat}|{kind:'damage';stat:DamageEffectKind};
export type Formula=
  |{kind:'constant';value:number}
  |{kind:'coefficient';index:number;multiplier:number}
  |{kind:'per_stack';value:number}
  |{kind:'conversion';stat:'ATK'|'HP'|'DEF'|'SPD'|'Elation';index:number;flatIndex?:number;cap?:number};
export type Lifetime={kind:'scenario'}|{kind:'turns';count:number;clock:'source'|'recipient';boundary:'turn_start'|'turn_end'};
export type EffectDefinition={
  id:string;label:string;source:EffectSource;trigger:Trigger;recipient:Recipient;channel:Channel;
  formula:Formula;validation:'verified'|'unsupported';condition?:string;
  stacking:{max:number;mode:'replace'|'add';refresh:'reset'|'retain'};
  lifetime:Lifetime;sampling:'snapshot'|'dynamic';order:number;
};
export type EffectInput={
  sourceUnitId:string;targetUnitId:string;targetSide:'ally'|'enemy';event:Trigger;
  conditions?:Record<string,boolean|number|undefined>;coefficients?:readonly number[];
  sourceStats?:Partial<Record<'ATK'|'HP'|'DEF'|'SPD'|'Elation',number>>;
  stacks?:number;eligible?:boolean;sourceCharacterId?:string;sourceFormId?:string;
};
export type EffectEvaluation={status:'applied';value:number;stacks:number;definition:EffectDefinition;input:EffectInput}
  |{status:'inactive'|'unsupported'|'invalid';reason:string;definition:EffectDefinition};
export type ActiveEffect={definition:EffectDefinition;input:EffectInput;stacks:number;remaining:number|null;snapshot:number|null};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const validAmount=(n:unknown):n is number=>finite(n)&&Math.abs(n)<=100000;
const boundedInt=(n:number,min:number,max:number)=>Number.isInteger(n)&&n>=min&&n<=max;
function validDefinition(d:EffectDefinition):boolean{
  return !!d.id&&!!d.source.id&&!!d.label&&boundedInt(d.stacking.max,1,1000)&&Number.isFinite(d.order)&&
    (d.lifetime.kind==='scenario'||boundedInt(d.lifetime.count,1,1000));
}
function matchesTarget(d:EffectDefinition,i:EffectInput):boolean{
  if(d.recipient==='enemy')return i.targetSide==='enemy';
  if(i.targetSide!=='ally')return false;
  return d.recipient==='allies'||(d.recipient==='self'?i.sourceUnitId===i.targetUnitId:i.sourceUnitId!==i.targetUnitId);
}
function amount(d:EffectDefinition,i:EffectInput,stacks:number):number|undefined{
  const f=d.formula;
  if(f.kind==='constant')return f.value;
  if(f.kind==='per_stack')return f.value*stacks;
  const coefficient=i.coefficients?.[f.index];
  if(!finite(coefficient))return;
  if(f.kind==='coefficient')return coefficient*f.multiplier;
  const base=i.sourceStats?.[f.stat];
  const flat=f.flatIndex===undefined?0:i.coefficients?.[f.flatIndex];
  if(!finite(base)||!finite(flat))return;
  const converted=coefficient*base+flat;
  return f.cap===undefined?converted:Math.min(converted,f.cap);
}
export function evaluateEffect(d:EffectDefinition,i:EffectInput):EffectEvaluation{
  const reject=(status:'inactive'|'unsupported'|'invalid',reason:string):EffectEvaluation=>({status,reason,definition:d});
  if(d.validation!=='verified')return reject('unsupported','Effect has no verified executable rule.');
  if(!validDefinition(d)||!i.sourceUnitId||!i.targetUnitId)return reject('invalid','Invalid effect definition or unit identity.');
  if(i.eligible===false||d.trigger!==i.event||!matchesTarget(d,i))return reject('inactive','Eligibility, event or recipient does not match.');
  if(d.source.characterId&&d.source.characterId!==i.sourceCharacterId)return reject('inactive','Character ID does not match.');
  if(d.source.formId&&d.source.formId!==i.sourceFormId)return reject('inactive','Form ID does not match.');
  if(d.condition){
    const condition=i.conditions?.[d.condition];
    if(condition!==true&&!(finite(condition)&&condition>0))return reject('inactive','Condition is not active.');
  }
  const count=i.stacks??1;
  if(!Number.isInteger(count)||count<0)return reject('invalid','Invalid stack count.');
  if(count===0)return reject('inactive','No active stacks.');
  const stacks=Math.min(count,d.stacking.max);
  const value=amount(d,i,stacks);
  if(!validAmount(value))return reject('invalid','Required coefficient or source stat is missing or invalid.');
  return {status:'applied',value:Math.round(value*10000)/10000,stacks,definition:d,input:i};
}
export function evaluateEffects(entries:readonly {definition:EffectDefinition;input:EffectInput}[]):EffectEvaluation[]{
  // Stable order also preserves caller order for equal priority.
  return [...entries].sort((a,b)=>a.definition.order-b.definition.order).map(e=>evaluateEffect(e.definition,e.input));
}
const identity=(d:EffectDefinition,i:EffectInput)=>JSON.stringify([d.id,i.sourceUnitId,i.targetUnitId]);
/** Explicit application/refresh. State is per effect, caster and recipient. */
export function activateEffect(active:readonly ActiveEffect[],d:EffectDefinition,i:EffectInput):{active:ActiveEffect[];result:EffectEvaluation}{
  const result=evaluateEffect(d,i);
  if(result.status!=='applied')return {active:[...active],result};
  const key=identity(d,i),old=active.find(x=>identity(x.definition,x.input)===key);
  const stacks=d.stacking.mode==='add'?Math.min(d.stacking.max,(old?.stacks??0)+result.stacks):result.stacks;
  const merged=evaluateEffect(d,{...i,stacks});
  if(merged.status!=='applied')return {active:[...active],result:merged};
  const duration=d.lifetime.kind==='turns'?d.lifetime.count:null;
  const entry:ActiveEffect={definition:d,input:{...i,coefficients:i.coefficients&&[...i.coefficients],sourceStats:i.sourceStats&&{...i.sourceStats},conditions:i.conditions&&{...i.conditions}},stacks,
    remaining:old&&d.stacking.refresh==='retain'?old.remaining:duration,
    snapshot:d.sampling==='snapshot'?merged.value:null};
  return {active:[...active.filter(x=>identity(x.definition,x.input)!==key),entry],result:merged};
}
export function advanceEffects(active:readonly ActiveEffect[],event:'turn_start'|'turn_end',unitId:string):ActiveEffect[]{
  return active.flatMap(a=>{
    const life=a.definition.lifetime;
    if(life.kind!=='turns'||life.boundary!==event||a.remaining===null)return [a];
    const owner=life.clock==='source'?a.input.sourceUnitId:a.input.targetUnitId;
    if(owner!==unitId)return [a];
    return a.remaining>1?[{...a,remaining:a.remaining-1}]:[];
  });
}
export function readActiveEffects(active:readonly ActiveEffect[],currentStats:Readonly<Record<string,EffectInput['sourceStats']>>={}):EffectEvaluation[]{
  return [...active].sort((a,b)=>a.definition.order-b.definition.order).map(a=>{
    if(a.snapshot!==null)return {status:'applied',value:a.snapshot,stacks:a.stacks,definition:a.definition,input:a.input};
    return evaluateEffect(a.definition,{...a.input,stacks:a.stacks,sourceStats:currentStats[a.input.sourceUnitId]??a.input.sourceStats});
  });
}

/** An action packet is an ordered group of identical damage instances.
 * Target and damage family are machine-readable; labels never affect routing.
 * Repeated hits are grouped only when their modifiers and target are identical.
 */
export type ActionDamageKind='direct'|'dot'|'detonation'|'elation';
export type ActionTarget='inspected'|'adjacent';
export type ActionSource={characterId:string;formId:string;abilityId:string;actionId:string;level:number};
export type ActionPacket={
  label:string;kind:ActionDamageKind;coefficient:number;count:number;
  element:'Physical'|'Fire'|'Ice'|'Lightning'|'Wind'|'Quantum'|'Imaginary';
  scalingStat:'ATK'|'HP'|'DEF'|'none';target:ActionTarget;
  order?:number;source?:ActionSource;trigger?:Trigger;
  defIgnoreBonus?:number;isFollowUp?:boolean;usingBanger?:boolean;
  pointsOverride?:number;preMitigatedInput?:number;
  elationAtkCoefficient?:number;minimumElation?:number;critRateOverride?:number;critDamageOverride?:number;
  critRateBonus?:number;critDamageBonus?:number;
  vulnerabilityBonus?:number;manualAllyProfile?:boolean;attackerUnitId?:string;useCasterElationFloor?:boolean;
  elationOverride?:number;critOverflowPoints?:number;critPerPoint?:number;critDamagePerOverflow?:number;
};
export type ActionDiagnostic={order:number;label:string;status:'invalid'|'unsupported';reason:string};
export function validateActionPacket(p:ActionPacket):string|null{
  if(!p.label||!['direct','dot','detonation','elation'].includes(p.kind))return 'Unknown damage family.';
  if(!['inspected','adjacent'].includes(p.target))return 'Explicit target is required.';
  if(!finite(p.coefficient)||p.coefficient<0||p.coefficient>100000||!boundedInt(p.count,1,100))return 'Invalid coefficient or hit count.';
  if(!['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'].includes(p.element))return 'Unknown element.';
  if(!(['direct','dot'].includes(p.kind)?['ATK','HP','DEF'].includes(p.scalingStat):p.scalingStat==='none'))return 'Scaling stat does not match damage family.';
  if(p.defIgnoreBonus!==undefined&&!validAmount(p.defIgnoreBonus))return 'Invalid DEF ignore.';
  for(const v of [p.critRateBonus,p.critDamageBonus,p.elationAtkCoefficient,p.minimumElation,p.critRateOverride,p.critDamageOverride,p.elationOverride,p.critOverflowPoints,p.critPerPoint,p.critDamagePerOverflow])if(v!==undefined&&(!finite(v)||v<0||v>100000))return 'Invalid action stat override.';
  if(p.vulnerabilityBonus!==undefined&&!validAmount(p.vulnerabilityBonus))return 'Invalid vulnerability bonus.';
  if(p.pointsOverride!==undefined&&(!finite(p.pointsOverride)||p.pointsOverride<0||p.pointsOverride>100000))return 'Invalid Elation points override.';
  if(p.preMitigatedInput!==undefined&&(p.kind!=='detonation'||!finite(p.preMitigatedInput)||p.preMitigatedInput<0||p.preMitigatedInput>1e12))return 'Invalid pre-mitigated damage input.';
  if(p.attackerUnitId!==undefined&&(typeof p.attackerUnitId!=='string'||!p.attackerUnitId||p.attackerUnitId.length>128))return 'Invalid attacker identity.';
  if(p.order!==undefined&&!boundedInt(p.order,0,100000))return 'Invalid action order.';
  if(p.source&&(!p.source.characterId||!p.source.formId||!p.source.abilityId||!p.source.actionId||!boundedInt(p.source.level,1,100)))return 'Invalid action source.';
  return null;
}
export type RoutedDamageModifier={kind:DamageEffectKind;value:number;source:string;target:'self'|'enemy';
  targetId?:ActionTarget;damageKinds?:readonly ActionDamageKind[];followUpOnly?:boolean};
export function routeDamageModifiers(modifiers:readonly RoutedDamageModifier[],packet:ActionPacket):{effects:RoutedDamageModifier[];warnings:string[]}{
  const effects:RoutedDamageModifier[]=[],warnings:string[]=[];
  for(const e of modifiers){
    if(!['dmgBonus','defReduction','defIgnore','resPen','vulnerability'].includes(e.kind)||!finite(e.value)||Math.abs(e.value)>10000||!['self','enemy'].includes(e.target)||
      (e.targetId!==undefined&&!['inspected','adjacent'].includes(e.targetId))||
      (e.damageKinds!==undefined&&(!Array.isArray(e.damageKinds)||e.damageKinds.some(k=>!['direct','dot','detonation','elation'].includes(k))))){
      warnings.push('Invalid damage modifier excluded: '+e.source);continue;
    }
    // Detonation inputs already include mitigation and all original modifiers.
    if(packet.kind==='detonation'||(packet.kind==='elation'&&e.kind==='dmgBonus'))continue;
    if(e.damageKinds&&!e.damageKinds.includes(packet.kind))continue;
    if(e.followUpOnly&&!packet.isFollowUp)continue;
    // An enemy debuff without target identity is only known on the inspected enemy.
    if(e.target==='enemy'&&(e.targetId??'inspected')!==packet.target)continue;
    if(e.target==='self'&&e.targetId&&e.targetId!==packet.target)continue;
    effects.push(e);
  }
  return {effects,warnings};
}
export function prepareActionPackets(packets:readonly ActionPacket[]):{packets:ActionPacket[];diagnostics:ActionDiagnostic[]}{
  const prepared:ActionPacket[]=[],diagnostics:ActionDiagnostic[]=[];
  packets.forEach((packet,index)=>{
    const p={...packet,order:packet.order??index};
    const error=validateActionPacket(p);
    if(error)diagnostics.push({order:index,label:packet.label,status:'invalid',reason:error});
    else prepared.push(p);
  });
  return {packets:prepared.sort((a,b)=>(a.order??0)-(b.order??0)),diagnostics};
}

export type ReplayStep=
  |{kind:'activate';definition:EffectDefinition;input:EffectInput}
  |{kind:'deactivate';sourceUnitId:string;effectId:string}
  |{kind:'turn';event:'turn_start'|'turn_end';unitId:string}
  |{kind:'extendRecipientBuffs';unitId:string}
  |{kind:'stats';unitId:string;stats:EffectInput['sourceStats']}
  |{kind:'hit';packet:ActionPacket;attackerId:string;enemyId:string;instantEligible?:boolean;instantId?:string;instantHitIndex?:number;lootId?:string};
export type ReplayHit={packet:ActionPacket;attackerId:string;enemyId:string;effects:EffectEvaluation[];instantEligible?:boolean;instantId?:string;instantHitIndex?:number;lootId?:string};
export type ReplayResult={hits:ReplayHit[];active:ActiveEffect[];diagnostics:string[]};
/** Explicit event stream only. A hit never guesses or recursively fires a kit trigger.
 * Effects apply to the exact recipient; each packet is split into single hits.
 * For intervening changes supply separate hit steps and explicit activation/turn steps.
 */
export function replayActionEffects(steps:readonly ReplayStep[],initial:readonly ActiveEffect[]=[]):ReplayResult{
  let active=[...initial];
  const hits:ReplayHit[]=[],diagnostics:string[]=[];
  const stats:Record<string,EffectInput['sourceStats']>={};
  for(const step of steps){
    if(step.kind==='deactivate'){active=active.filter(a=>!(a.input.sourceUnitId===step.sourceUnitId&&a.definition.id===step.effectId));continue;}
    if(step.kind==='stats'){stats[step.unitId]={...step.stats};continue;}
    if(step.kind==='turn'){active=advanceEffects(active,step.event,step.unitId);continue;}
    if(step.kind==='extendRecipientBuffs'){active=active.map(e=>e.input.targetSide==='ally'&&e.input.targetUnitId===step.unitId&&e.definition.lifetime.kind==='turns'&&e.remaining!==null?{...e,remaining:e.remaining+1}:e);continue;}
    if(step.kind==='activate'){
      const input={...step.input,sourceStats:stats[step.input.sourceUnitId]??step.input.sourceStats};
      const next=activateEffect(active,step.definition,input);
      active=next.active;
      if(next.result.status==='invalid'||next.result.status==='unsupported')diagnostics.push(step.definition.label+': '+next.result.reason);
      continue;
    }
    const error=validateActionPacket(step.packet);
    if(error||!step.attackerId||!step.enemyId){diagnostics.push(step.packet.label+': '+(error||'Missing combat unit identity.'));continue;}
    for(let index=0;index<step.packet.count;index++){
      const relevant=active.filter(a=>a.input.targetSide==='enemy'?a.input.targetUnitId===step.enemyId:a.input.targetUnitId===step.attackerId);
      const effects=readActiveEffects(relevant,stats);
      for(const effect of effects)if(effect.status==='invalid'||effect.status==='unsupported')diagnostics.push(effect.definition.label+': '+effect.reason);
      hits.push({packet:{...step.packet,count:1},attackerId:step.attackerId,enemyId:step.enemyId,effects,instantEligible:step.instantEligible,instantId:step.instantId,instantHitIndex:step.instantHitIndex===undefined?undefined:step.instantHitIndex+index,lootId:step.lootId});
    }
  }
  return {hits,active,diagnostics:[...new Set(diagnostics)]};
}

/** Manifest for a fully allocated explicit Instant; no inferred targets. */
export type InstantDamageGroup={id:string;ahaUnitId?:string;universal?:boolean;enemyIds:readonly string[];shareCoefficient:number;expectedHits:number;complete:boolean;hitPlan:readonly {attackerId:string;enemyId:string;packet:ActionPacket;eligible:boolean}[]};

/** One successful ranked Loot proc, with explicit post-hit HP snapshot for Sword. */
export type LootDamageGroup={id:string;unitId:string;hitPlan:readonly {enemyId:string;packet:ActionPacket}[];swordCoefficient?:number;postHitHp?:Readonly<Record<string,number>>};
