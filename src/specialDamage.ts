/**
 * PATHBOUND special damage instances, v1.
 *
 * DoT (ability-applied): standard damage buckets without CRIT.
 * Initial Weakness Break / Super Break: level-scaled Break formulas.
 * No kit-specific triggers, Break DoT, Entanglement, Elation, True DMG,
 * follow-up sequencing, or multi-instance rotation is implied.
 *
 * Percent inputs use displayed points; toughness units use the visible
 * in-game scale (ordinary Basic Attack typically removes 10).
 */
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
export type SpecialDamageKind='dot'|'weaknessBreak'|'superBreak';
export type SpecialDamageScenario={
  kind:SpecialDamageKind;
  attackMultiplier:number; // DoT tick %, e.g. 120 for 120% ATK
  scalingStat:'ATK'|'HP'|'DEF';
  dotElement:DamageScenario['element'];
  levelMultiplier:number; // explicit source; 80 => 3767.5533
  maxToughness:number; // visible maximum toughness, for initial Weakness Break
  eligibleToughness:number; // visible toughness reduction, for Super Break
  sourceMultiplier:number; // 100 = ordinary 1x source
  breakDamageBonus:number; // dedicated Break category only
  superBreakBonus:number; // dedicated Super Break category only
  sourceEnabled:boolean; // explicit active enabling effect, never automatic
  allowPreBreak:boolean; // ONLY when a verified kit-specific exception applies
};
export const BREAK_LEVEL_MULTIPLIERS:Record<number,number>={
  70:2659.6406,75:3239.9758,80:3767.5533
};
export const INITIAL_BREAK_ELEMENT:Record<DamageScenario['element'],number>={
  Physical:2,Fire:2,Wind:1.5,Lightning:1,Ice:1,Quantum:.5,Imaginary:.5
};
export const DEFAULT_SPECIAL_SCENARIO:SpecialDamageScenario={
  kind:'dot',attackMultiplier:100,scalingStat:'ATK',dotElement:'Physical',
  levelMultiplier:3767.5533,maxToughness:120,eligibleToughness:30,
  sourceMultiplier:100,breakDamageBonus:0,superBreakBonus:0,
  sourceEnabled:false,allowPreBreak:false
};
export type SpecialDamageResult={
  damage:number;components:{label:string;value:number}[];warnings:string[];
};
const valid=(x:number)=>typeof x==='number'&&Number.isFinite(x);
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
const round=(x:number)=>Math.round(x*10000)/10000;
export function sanitizeSpecialScenario(raw:unknown):SpecialDamageScenario{
  const result={...DEFAULT_SPECIAL_SCENARIO};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
  const v=raw as Record<string,unknown>;
  if(['dot','weaknessBreak','superBreak'].includes(String(v.kind)))result.kind=v.kind as SpecialDamageKind;
  if(['ATK','HP','DEF'].includes(String(v.scalingStat)))result.scalingStat=v.scalingStat as SpecialDamageScenario['scalingStat'];
  if(Object.prototype.hasOwnProperty.call(INITIAL_BREAK_ELEMENT,String(v.dotElement)))result.dotElement=v.dotElement as SpecialDamageScenario['dotElement'];
  for(const key of ['attackMultiplier','levelMultiplier','maxToughness','eligibleToughness','sourceMultiplier','breakDamageBonus','superBreakBonus'] as const)
    if(valid(v[key] as number))result[key]=v[key] as number;
  for(const key of ['attackMultiplier','levelMultiplier','maxToughness','eligibleToughness','sourceMultiplier'] as const)
    result[key]=clamp(result[key],0,100000);
  for(const key of ['breakDamageBonus','superBreakBonus'] as const)result[key]=clamp(result[key],-100,1000);
  result.sourceEnabled=v.sourceEnabled===true;
  result.allowPreBreak=v.allowPreBreak===true;
  return result;
}
export function calculateSpecialDamage(args:{
  stats:DamageStat[];
  enemy:DamageScenario;
  scenario:SpecialDamageScenario;
  effects?:DamageEffect[];
}):SpecialDamageResult|null{
  const {stats,enemy,scenario}=args;
  if(![enemy.attackerLevel,enemy.enemyLevel,enemy.enemyRes,enemy.defReduction,
    enemy.defIgnore,enemy.resPen,enemy.vulnerability,enemy.dmgBonus,
    scenario.attackMultiplier,scenario.levelMultiplier,scenario.maxToughness,
    scenario.eligibleToughness,scenario.sourceMultiplier,scenario.breakDamageBonus,
    scenario.superBreakBonus].every(valid))return null;
  if(enemy.attackerLevel<1||enemy.enemyLevel<1||scenario.attackMultiplier<0||
    scenario.maxToughness<0||scenario.eligibleToughness<0||scenario.levelMultiplier<=0||
    scenario.sourceMultiplier<0)return null;
  const effects=(args.effects||[]).filter(e=>valid(e.value)&&e.value>=-10000&&e.value<=10000);
  const extra=(type:string)=>effects.filter(e=>e.kind===type).reduce((n,e)=>n+e.value,0);
  const defense=(enemy.attackerLevel+20)/((enemy.attackerLevel+20)+(enemy.enemyLevel+20)*Math.max(0,1-(enemy.defReduction+enemy.defIgnore+extra('defReduction')+extra('defIgnore'))/100));
  const res=Math.max(.1,Math.min(2,1-(enemy.enemyRes-enemy.resPen-extra('resPen'))/100));
  const vulnerable=Math.max(0,1+(enemy.vulnerability+extra('vulnerability'))/100);
  const stat=(id:string)=>stats.find(x=>x.stat===id)?.value||0;
  const warning:string[]=[];
  const components:{label:string;value:number}[]=[];
  let base=0,bonus=1,broken=enemy.broken?1:.9;
  if(scenario.kind==='dot'){
    const amount=stats.find(x=>x.stat===scenario.scalingStat)?.value;
    if(amount===undefined||!valid(amount)||amount<0)return null;
    base=amount*scenario.attackMultiplier/100;
    const element=stat(scenario.dotElement+' DMG');
    bonus=Math.max(0,1+(enemy.dmgBonus+extra('dmgBonus')+element)/100);
    components.push({label:'DoT tick base',value:round(base)},{label:'DoT/element DMG bonus',value:round(bonus)});
    warning.push('Ability-applied DoT tick only; excludes Break DoTs, Arcana stacking, special DoT triggers and CRIT exceptions.');
  }else if(scenario.kind==='weaknessBreak'){
    if(!scenario.sourceEnabled||enemy.broken)return null;
    base=scenario.levelMultiplier*INITIAL_BREAK_ELEMENT[scenario.dotElement]*(0.5+scenario.maxToughness/40);
    bonus=Math.max(0,1+scenario.breakDamageBonus/100);
    broken=.9; // the hit depletes the bar from the unbroken state
    components.push({label:'Initial Break base',value:round(base)},{label:'Break DMG bonus',value:round(bonus)});
  }else if(scenario.kind==='superBreak'){
    if(!scenario.sourceEnabled||(!enemy.broken&&!scenario.allowPreBreak))return null;
    base=scenario.levelMultiplier*(scenario.eligibleToughness/10)*(scenario.sourceMultiplier/100);
    bonus=Math.max(0,1+scenario.breakDamageBonus/100)*
      Math.max(0,1+scenario.superBreakBonus/100);
    components.push({label:'Super Break base',value:round(base)},{label:'Break × Super Break bonus',value:round(bonus)});
    if(scenario.allowPreBreak&&!enemy.broken)warning.push('Pre-Break conversion explicitly enabled; use only with a verified character ability that permits it.');
  }else return null;
  if(scenario.kind!=='dot')bonus*=Math.max(0,1+stat('Break Effect')/100);
  const damage=base*bonus*defense*res*vulnerable*broken;
  components.push(
    {label:'Total category bonus',value:round(bonus)},
    {label:'DEF multiplier',value:round(defense)},
    {label:'RES multiplier',value:round(res)},
    {label:'Vulnerability',value:round(vulnerable)},
    {label:'Toughness state',value:broken}
  );
  warning.push('Special damage does not use ordinary CRIT; applies only explicitly eligible modifiers.');
  return {damage:round(damage),components,warnings:warning};
}
