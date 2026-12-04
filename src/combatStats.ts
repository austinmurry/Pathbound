import type {Calculation,StatValue} from './hsrStats';

export type CombatStat='HP%'|'HP'|'ATK%'|'ATK'|'DEF%'|'DEF'|'SPD%'|'SPD'|'CRIT Rate'|'CRIT DMG'|'Effect Hit Rate'|'Effect RES'|'Break Effect'|'Outgoing Healing Boost'|'Energy Regeneration Rate'|'Physical DMG'|'Fire DMG'|'Ice DMG'|'Lightning DMG'|'Wind DMG'|'Quantum DMG'|'Imaginary DMG'|'Elation';
export const COMBAT_STATS:CombatStat[]=['HP%','HP','ATK%','ATK','DEF%','DEF','SPD%','SPD','CRIT Rate','CRIT DMG','Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation'];
export type CombatBuff={id:string;label:string;stat:CombatStat;value:number;enabled:boolean};
export type CombatConditions={longevousStacks:number;pioneerTriggered:boolean;izumoSamePath:boolean;bananaSummon:boolean};
export const DEFAULT_CONDITIONS:CombatConditions={longevousStacks:0,pioneerTriggered:false,izumoSamePath:false,bananaSummon:false};
export type CombatEffect={stat:CombatStat;value:number;source:string};
export type CombatResult={stats:StatValue[];effects:CombatEffect[];errors:string[]};
const key=(x:string)=>x.toLowerCase().replace(/[^a-z0-9]/g,'');
export function combatSetConditions(sets:string[],conditions:CombatConditions):CombatEffect[]{
  const count=(name:string)=>sets.filter(x=>key(x)===key(name)).length;
  const effects:CombatEffect[]=[];
  // 4-piece Longevous Disciple: +8% CRIT Rate per proc, max 2.
  if(count('Longevous Disciple')>=4&&conditions.longevousStacks>0)
    effects.push({stat:'CRIT Rate',value:8*Math.min(2,Math.max(0,conditions.longevousStacks)),source:'Longevous Disciple: active stacks'});
  // 4-piece Pioneer: already grants permanent 4% CRIT Rate in sheet;
  // triggering doubles that property, adding an extra 4%.
  if(count('Pioneer Diver of Dead Waters')>=4&&conditions.pioneerTriggered)
    effects.push({stat:'CRIT Rate',value:4,source:'Pioneer: triggered 4-piece CRIT bonus'});
  // Izumo planar: same-path teammate grants +12% CRIT Rate upon entering battle.
  if(count('Izumo Gensei and Takama Divine Realm')>=2&&conditions.izumoSamePath)
    effects.push({stat:'CRIT Rate',value:12,source:'Izumo: another ally shares the Path'});
  // BananAmusement: active summon grants 32% additional CRIT DMG.
  if(count('The Wondrous BananAmusement Park')>=2&&conditions.bananaSummon)
    effects.push({stat:'CRIT DMG',value:32,source:'BananAmusement: summon present'});
  return effects;
}
export function calculateCombat(sheet:Calculation,sets:string[],conditions:CombatConditions,buffs:CombatBuff[]):CombatResult{
  const errors:string[]=[];
  const effects=combatSetConditions(sets,conditions);
  for(const buff of buffs){
    if(!buff.enabled)continue;
    if(!COMBAT_STATS.includes(buff.stat)||!Number.isFinite(buff.value)||Math.abs(buff.value)>100000){
      errors.push('Invalid buff: '+buff.label);continue;
    }
    effects.push({stat:buff.stat,value:buff.value,source:buff.label.trim()||'Manual combat modifier'});
  }
  const values=new Map(sheet.stats.map(v=>[v.stat,v.value]));
  const grouped=new Map<CombatStat,number>();
  for(const effect of effects)grouped.set(effect.stat,(grouped.get(effect.stat)||0)+effect.value);
  const base=new Map(sheet.base.map(v=>[v.stat,v.value]));
  const raw=new Map((sheet.rawStats||sheet.stats).map(v=>[v.stat,v.value]));
  for(const stat of ['HP','ATK','DEF'] as const){
    const percent=grouped.get((stat+'%') as CombatStat)||0;
    const flat=grouped.get(stat)||0;
    if(percent||flat){
      const next=(raw.get(stat)||0)+(base.get(stat)||0)*percent/100+flat;
      values.set(stat,Math.floor(next+1e-7));
    }
  }
  const spdPercent=grouped.get('SPD%')||0;
  const spdFlat=grouped.get('SPD')||0;
  if(spdPercent||spdFlat)values.set('SPD',Math.round(((raw.get('SPD')||0)+(base.get('SPD')||0)*spdPercent/100+spdFlat)*10000)/10000);
  for(const [stat,amount] of grouped){
    if(['HP','HP%','ATK','ATK%','DEF','DEF%','SPD','SPD%'].includes(stat))continue;
    values.set(stat,Math.round(((raw.get(stat)||0)+amount)*10000)/10000);
  }
  const stats=sheet.stats.map(v=>({stat:v.stat,value:values.get(v.stat)??v.value}));
  return {stats,effects,errors};
}
