import type {Calculation,StatValue,GameData} from './hsrStats';
import {evaluateRules,evaluateRulesDetailed} from './effectRules';

export type CombatStat='HP%'|'HP'|'ATK%'|'ATK'|'DEF%'|'DEF'|'SPD%'|'SPD'|'CRIT Rate'|'CRIT DMG'|'Effect Hit Rate'|'Effect RES'|'Break Effect'|'Outgoing Healing Boost'|'Energy Regeneration Rate'|'Physical DMG'|'Fire DMG'|'Ice DMG'|'Lightning DMG'|'Wind DMG'|'Quantum DMG'|'Imaginary DMG'|'Elation';
export const COMBAT_STATS:CombatStat[]=['HP%','HP','ATK%','ATK','DEF%','DEF','SPD%','SPD','CRIT Rate','CRIT DMG','Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation'];
export type CombatBuff={id:string;label:string;stat:CombatStat;value:number;enabled:boolean};
export type CombatConditions={longevousStacks:number;pioneerTriggered:boolean;izumoSamePath:boolean;bananaSummon:boolean;onlySilenceFewEnemies:boolean;cruisingLowHp:boolean;cruisingDefeat:boolean};
export const DEFAULT_CONDITIONS:CombatConditions={longevousStacks:0,pioneerTriggered:false,izumoSamePath:false,bananaSummon:false,onlySilenceFewEnemies:false,cruisingLowHp:false,cruisingDefeat:false};
export type CombatEffect={stat:CombatStat;value:number;source:string};
export type CombatResult={stats:StatValue[];effects:CombatEffect[];errors:string[]};
const key=(x:string)=>x.toLowerCase().replace(/[^a-z0-9]/g,'');
export function combatSetConditions(sets:string[],conditions:CombatConditions):CombatEffect[]{
  return evaluateRules({sets,conditions}).map(({stat,value,source})=>({stat,value,source}));
}
export type CharacterContext={characterId:string;eidolons:number;lightConeId?:string|null;superimposition?:number|null;lightConePathEligible?:boolean;gameData?:Pick<GameData,'light_cone_ranks'>};
export function characterEidolonEffects(_context:CharacterContext):CombatEffect[]{
  // Permanent Eidolons are handled in the sheet calculator. Combat-only
  // Eidolon triggers require explicitly verified character-specific rules.
  return [];
}
export function conditionalConeEffects(context:CharacterContext,conditions:CombatConditions):CombatEffect[]{
  const params=context.gameData?.light_cone_ranks;
  return evaluateRules({
    sets:[],conditions,lightConeId:context.lightConeId,
    lightConePathEligible:context.lightConePathEligible,
    superimposition:context.superimposition,
    lightConeRanks:params
  }).map(({stat,value,source})=>({stat,value,source}));
}
export function sanitizeScenario(value:unknown):{conditions:CombatConditions;buffs:CombatBuff[]}{
  const obj=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
  const saved=obj.conditions&&typeof obj.conditions==='object'&&!Array.isArray(obj.conditions)?obj.conditions as Record<string,unknown>:{};
  const conditions={...DEFAULT_CONDITIONS};
  (Object.keys(DEFAULT_CONDITIONS) as (keyof CombatConditions)[]).forEach(k=>{
    if(k==='longevousStacks'){
      const n=Number(saved[k]);conditions.longevousStacks=Number.isInteger(n)?Math.min(2,Math.max(0,n)):0;
    }else if(typeof saved[k]==='boolean')conditions[k]=saved[k] as never;
  });
  const buffs=Array.isArray(obj.buffs)?obj.buffs.slice(0,24).flatMap((raw:unknown)=>{
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return [];
    const v=raw as Record<string,unknown>;
    if(typeof v.id!=='string'||typeof v.label!=='string'||typeof v.stat!=='string'||!COMBAT_STATS.includes(v.stat as CombatStat)||typeof v.value!=='number'||!Number.isFinite(v.value)||Math.abs(v.value)>100000)return [];
    return [{id:v.id.slice(0,120),label:v.label.slice(0,120),stat:v.stat as CombatStat,value:v.value,enabled:v.enabled===true}];
  }):[];
  return {conditions,buffs};
}
export function calculateCombat(sheet:Calculation,sets:string[],conditions:CombatConditions,buffs:CombatBuff[],context?:CharacterContext,teammateEffects:CombatEffect[]=[]):CombatResult{
  const errors:string[]=[];
  const evaluated=evaluateRulesDetailed({sets,conditions,lightConeId:context?.lightConeId,
    lightConePathEligible:context?.lightConePathEligible,superimposition:context?.superimposition,
    lightConeRanks:context?.gameData?.light_cone_ranks});
  const effects:CombatEffect[]=evaluated.applied.map(({stat,value,source})=>({stat,value,source}));
  errors.push(...evaluated.diagnostics);
  if(context)effects.push(...characterEidolonEffects(context));
  for(const effect of teammateEffects){
    if(COMBAT_STATS.includes(effect.stat)&&Number.isFinite(effect.value)&&Math.abs(effect.value)<100000)effects.push(effect);
    else errors.push('Invalid teammate effect: '+effect.source);
  }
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
