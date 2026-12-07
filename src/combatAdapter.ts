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
