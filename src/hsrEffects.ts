/** Static, unconditional HSR stat properties from pinned StarRailRes data.
 *  In-combat procs and character-specific skill multipliers are intentionally excluded.
 */
export type Property={type:string;value:number};
export type TraceTreeNode={id:string;name?:string;desc?:string;max_level?:number;levels?:{promotion:number;properties?:Property[]}[];icon?:string};
export type ConeRank={id:string;skill?:string;desc?:string;params?:number[][];properties?:Property[][]};
export type Effect={stat:string;value:number;origin:string};
const PROP:Record<string,string>={
  HPAddedRatio:'HP%',AttackAddedRatio:'ATK%',DefenceAddedRatio:'DEF%',
  SpeedAddedRatio:'SPD%',SpeedDelta:'SPD',
  CriticalChanceBase:'CRIT Rate',CriticalDamageBase:'CRIT DMG',
  BreakDamageAddedRatioBase:'Break Effect',StatusProbabilityBase:'Effect Hit Rate',
  StatusResistanceBase:'Effect RES',HealRatioBase:'Outgoing Healing Boost',
  SPRatioBase:'Energy Regeneration Rate',PhysicalAddedRatio:'Physical DMG',
  FireAddedRatio:'Fire DMG',IceAddedRatio:'Ice DMG',ThunderAddedRatio:'Lightning DMG',
  WindAddedRatio:'Wind DMG',QuantumAddedRatio:'Quantum DMG',
  ImaginaryAddedRatio:'Imaginary DMG',ElationDamageAddedRatioBase:'Elation',
  // Some raw effects (BaseSpeed, HealTakenRatio, AllDamageTypeAddedRatio)
  // are NOT included because their sheet/in-combat semantics need validation.
};
export function propertyEffects(properties:Property[]|undefined,origin:string):Effect[]{
  return (properties||[]).flatMap(p=>{
    const stat=PROP[p.type];
    if(!stat||!Number.isFinite(p.value))return [];
    return [{stat,value:p.type==='SpeedDelta'?p.value:p.value*100,origin}];
  });
}
export function isStatTrace(node:TraceTreeNode):boolean {
  return node.max_level===1&&!!node.levels?.[0]?.properties?.length;
}
export function unlockedTraceIds(traceLevels:unknown):Set<string>{
  if(!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return new Set();
  return new Set(Object.entries(traceLevels as Record<string,unknown>)
    .filter(([key,v])=>/^\d{7}$/.test(key)&&(v===true||v===1||v==='true'||(!!v&&typeof v==='object'&&(v as Record<string,unknown>).unlocked===true)))
    .map(([key])=>key));
}
export function traceEffects(
  charSkillTrees:string[]|undefined,trees:Record<string,TraceTreeNode>,traceLevels:unknown,
  ascension:number
):Effect[]{
  const unlocks=unlockedTraceIds(traceLevels);
  return (charSkillTrees||[]).flatMap(id=>{
    const node=trees[id];
    if(!node||!isStatTrace(node)||!unlocks.has(id))return [];
    const level=node.levels?.[0];
    if(!level||level.promotion>ascension)return [];
    return propertyEffects(level.properties,'Trace '+id);
  });
}
export function coneEffects(rank:ConeRank|undefined,superimposition:number):Effect[]{
  if(!rank||!Number.isInteger(superimposition)||superimposition<1||superimposition>5)return [];
  return propertyEffects(rank.properties?.[superimposition-1], 'Light Cone S'+superimposition);
}
