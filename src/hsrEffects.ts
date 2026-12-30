/** Static, unconditional HSR stat properties from pinned StarRailRes data.
 *  In-combat procs and character-specific skill multipliers are intentionally excluded.
 */
export type Property={type:string;value:number};
export type TraceTreeNode={id:string;name?:string;desc?:string;max_level?:number;params?:number[][];levels?:{promotion:number;properties?:Property[]}[];icon?:string};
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

/** Explicitly unlocked, ascension-eligible major trace parameters. */
export function majorTraceParameters(ids:readonly string[]|undefined,trees:Record<string,TraceTreeNode>,traceLevels:unknown,ascension:number):Record<string,number[]>{
 const unlocked=unlockedTraceIds(traceLevels);
 const result:Record<string,number[]>={};
 for(const id of ids||[]){
  const node=trees[id],params=node?.params?.[0],promotion=node?.levels?.[0]?.promotion;
  if(unlocked.has(id)&&typeof promotion==='number'&&promotion<=ascension&&params?.length&&params.every(Number.isFinite))result[id]=params;
 }
 return result;
}
export const PARTIAL_MAJOR_TRACE_IDS=new Set(['1505101','1505102','1511101','1502101','1502102','1502103','1511103','1501101','1501102','1501103','1503101','1503102','1513102','1506101','1506102','1506103','1513101','1513103','8009101','8009102','8010101','8010102']);
/** Compute only audited static/threshold portions, not resources or turn scheduling. */
export function majorTraceStatEffects(characterId:string,params:Readonly<Record<string,readonly number[]>>,stats:readonly {stat:string;value:number}[]):Effect[]{
 const spd=stats.find(s=>s.stat==='SPD')?.value;
 const out:Effect[]=[];
 const add=(id:string,stat:string,value:number)=>{if(Number.isFinite(value))out.push({stat,value:Math.round(value*10000)/10000,origin:'Major trace '+id});};
 if(characterId==='1505'&&params['1505101'])add('1505101','CRIT Rate',params['1505101'][0]*100);
 if(characterId==='1502'){
  const p=params['1502101'];
  if(p&&p.length>=5&&p[2]>0&&spd!==undefined&&spd>=p[0])add('1502101','Elation',(p[1]+Math.min(p[4],spd-p[0])/p[2]*p[3])*100);
  if(params['1502102'])add('1502102','CRIT DMG',params['1502102'][3]*100);
 }
 if(characterId==='1511'){
  const p=params['1511103'];
  if(p&&p.length>=4&&spd!==undefined&&spd>=p[0])add('1511103','Elation',(spd>=p[1]?p[3]:p[2])*100);
 }
 const value=(stat:string)=>stats.find(s=>s.stat===stat)?.value;
 const threshold=(id:string,stat:string)=>{const p=params[id],v=value(stat);if(p&&p.length>=5&&p[2]>0&&v!==undefined&&v>=p[0])add(id,'Elation',(p[1]+Math.min(p[4],v-p[0])/p[2]*p[3])*100);};
 const excess=(id:string,stat:string)=>{const p=params[id],v=value(stat);if(p&&p.length>=4&&p[1]>0&&v!==undefined&&v>p[0])add(id,'Elation',Math.min(p[3],(v-p[0])/p[1]*p[2])*100);};
 if(characterId==='1501')excess('1501101','ATK');
 if(characterId==='1503'){
  threshold('1503101','DEF');
  const rate=params['1503101']?.[5];
  const elation=(value('Elation')??0)+(out.find(e=>e.stat==='Elation')?.value??0);
  if(Number.isFinite(rate)&&rate>=0&&elation>0)add('1503101','Outgoing Healing Boost',elation*rate);
 }
 if(characterId==='1506')threshold('1506101','SPD');
 if(characterId==='1513'){threshold('1513101','SPD');if(params['1513103'])add('1513103','CRIT DMG',params['1513103'][0]*100);}
 if(['8009','8010'].includes(characterId)){excess(characterId+'101','ATK');if(params[characterId+'102'])add(characterId+'102','CRIT Rate',params[characterId+'102'][0]*100);}
 return out;
}

/** Dynamic local character conversion, applied once after CRIT buffs. */
export function characterTalentStatEffects(characterId:string,traceLevels:unknown,skills:Record<string,{params?:number[][]}>,stats:readonly {stat:string;value:number}[]):Effect[]{
 if(characterId!=='1505'||!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return [];
 const lv=Number((traceLevels as Record<string,unknown>)['150504']);
 if(!Number.isInteger(lv)||lv<1)return [];
 const rate=skills['150504']?.params?.[lv-1]?.[4],cd=stats.find(s=>s.stat==='CRIT DMG')?.value;
 if(typeof rate!=='number'||!Number.isFinite(rate)||rate<0||cd===undefined||!Number.isFinite(cd)||cd<0)return [];
 return [{stat:'Elation',value:Math.round(rate*cd*10000)/10000,origin:'Evanescia Talent · CRIT DMG conversion'}];
}
