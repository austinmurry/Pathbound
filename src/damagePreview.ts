/**
 * Generic single-hit direct-damage preview.
 * Based on the documented HSR direct-damage multiplier buckets. This is not a
 * character-rotation, DoT, Break, Super Break or Elation damage simulation.
 * All percentage inputs use displayed percentage points (20 => 20%).
 */
export type DamageStat={stat:string;value:number};
export type DamageEffectKind='dmgBonus'|'defReduction'|'defIgnore'|'resPen'|'vulnerability';
export type DamageEffect={kind:DamageEffectKind;value:number;source:string;target:'self'|'enemy';targetId?:'inspected'|'adjacent';damageKinds?:readonly ('direct'|'dot'|'detonation'|'elation')[];followUpOnly?:boolean};
export type DamageScenario={
  attackerLevel:number;
  enemyLevel:number;
  enemyRes:number;
  defReduction:number;
  defIgnore:number;
  resPen:number;
  vulnerability:number;
  dmgBonus:number;
  multiplier:number;
  scalingStat:'ATK'|'HP'|'DEF';
  element:'Physical'|'Fire'|'Ice'|'Lightning'|'Wind'|'Quantum'|'Imaginary';
  broken:boolean;
};
export const DEFAULT_DAMAGE_SCENARIO:DamageScenario={
  attackerLevel:80,enemyLevel:80,enemyRes:0,
  defReduction:0,defIgnore:0,resPen:0,vulnerability:0,dmgBonus:0,
  multiplier:100,scalingStat:'ATK',element:'Physical',broken:false
};
export type DamageResult={
  nonCrit:number;crit:number;average:number;
  buckets:{name:string;value:number}[];
  effects:DamageEffect[];warnings:string[];
};
const finite=(n:number)=>typeof n==='number'&&Number.isFinite(n);
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const round=(n:number)=>Math.round(n*10000)/10000;
const sum=(kind:DamageEffectKind,effects:DamageEffect[])=>effects.filter(e=>e.kind===kind).reduce((n,e)=>n+e.value,0);
export function sanitizeDamageScenario(raw:unknown):DamageScenario{
  const next={...DEFAULT_DAMAGE_SCENARIO};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return next;
  const input=raw as Record<string,unknown>;
  for(const key of ['attackerLevel','enemyLevel','enemyRes','defReduction','defIgnore','resPen','vulnerability','dmgBonus','multiplier'] as const){
    if(finite(input[key] as number))next[key]=input[key] as number;
  }
  next.attackerLevel=clamp(Math.round(next.attackerLevel),1,100);
  next.enemyLevel=clamp(Math.round(next.enemyLevel),1,200);
  next.enemyRes=clamp(next.enemyRes,-100,100);
  for(const key of ['defReduction','defIgnore','resPen','vulnerability','dmgBonus'] as const)next[key]=clamp(next[key],-100,1000);
  next.multiplier=clamp(next.multiplier,0,5000);
  if(['ATK','HP','DEF'].includes(String(input.scalingStat)))next.scalingStat=input.scalingStat as DamageScenario['scalingStat'];
  if(['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'].includes(String(input.element)))next.element=input.element as DamageScenario['element'];
  next.broken=input.broken===true;
  return next;
}
export function calculateDirectDamage(args:{
  stats:DamageStat[];scenario:DamageScenario;effects?:DamageEffect[];
}):DamageResult|null{
  const {stats,scenario}=args;
  if(![scenario.attackerLevel,scenario.enemyLevel,scenario.multiplier,scenario.enemyRes,scenario.defReduction,scenario.defIgnore,scenario.resPen,scenario.vulnerability,scenario.dmgBonus].every(finite))return null;
  if(scenario.attackerLevel<1||scenario.enemyLevel<1||scenario.multiplier<0)return null;
  const scaling=stats.find(s=>s.stat===scenario.scalingStat)?.value;
  if(scaling===undefined||!finite(scaling)||scaling<0)return null;
  const warnings:string[]=[];
  const effects=(args.effects||[]).filter(e=>{
    const valid=['dmgBonus','defReduction','defIgnore','resPen','vulnerability'].includes(e.kind)&&
      ['self','enemy'].includes(e.target)&&finite(e.value)&&Math.abs(e.value)<=10000;
    if(!valid)warnings.push('Invalid damage effect excluded: '+e.source);
    return valid;
  });
  const dmgBonus=scenario.dmgBonus+sum('dmgBonus',effects);
  const defReduction=scenario.defReduction+sum('defReduction',effects);
  const defIgnore=scenario.defIgnore+sum('defIgnore',effects);
  const resPen=scenario.resPen+sum('resPen',effects);
  const vulnerability=scenario.vulnerability+sum('vulnerability',effects);
  const elemental=stats.find(s=>s.stat===scenario.element+' DMG')?.value||0;
  const damageBoost=Math.max(0,1+(dmgBonus+elemental)/100);
  const levelA=scenario.attackerLevel+20;
  const levelE=scenario.enemyLevel+20;
  // Effective DEF cannot be negative. DEF shred and ignore share a bucket.
  const defense=levelA/(levelA+levelE*Math.max(0,1-(defReduction+defIgnore)/100));
  const effectiveRes=clamp((scenario.enemyRes-resPen)/100,-1,0.9);
  const resistance=1-effectiveRes;
  const taken=Math.max(0,1+vulnerability/100);
  const toughness=scenario.broken?1:0.9;
  const base=scaling*scenario.multiplier/100;
  const nonCrit=base*damageBoost*defense*resistance*taken*toughness;
  const rate=clamp((stats.find(s=>s.stat==='CRIT Rate')?.value||0)/100,0,1);
  const critDmg=Math.max(0,(stats.find(s=>s.stat==='CRIT DMG')?.value||0)/100);
  const crit=nonCrit*(1+critDmg);
  return {nonCrit:round(nonCrit),crit:round(crit),average:round(nonCrit*(1+rate*critDmg)),effects,warnings,
    buckets:[
      {name:'Base hit',value:round(base)},
      {name:'DMG bonus',value:round(damageBoost)},
      {name:'Enemy DEF',value:round(defense)},
      {name:'Enemy RES',value:round(resistance)},
      {name:'Vulnerability',value:round(taken)},
      {name:'Toughness',value:toughness},
      {name:'Crit rate',value:round(rate)},
      {name:'Crit damage',value:round(critDmg)}
    ]
  };
}
