/**
 * Honest effect coverage registry. Entries marked "modelled" have a
 * dedicated runtime implementation; all other effects remain readable
 * game-data descriptions, never silently assumed in damage calculations.
 */
import {TEAM_ABILITIES} from './teamBuffs';
import {propertyEffects,PARTIAL_MAJOR_TRACE_IDS,type Property} from './hsrEffects';
import {rulesForSource} from './effectRules';
import {MECHANIC_TEMPLATES} from './mechanicSequences';
import {HIT_PROFILES} from './hitProfiles';

export type Coverage='modelled'|'partial'|'reference';
export function skillCoverage(skillId:string):Coverage{
  return TEAM_ABILITIES.some(x=>x.skillId===skillId)||MECHANIC_TEMPLATES.some(x=>x.skillId===skillId)||HIT_PROFILES.some(x=>x.skillId===skillId)?'partial':'reference';
}
export function eidolonCoverage(characterId:string,rank:number):Coverage{
  return characterId==='1505'&&rank===2?'partial':'reference';
}
export function traceCoverage(hasStaticProperties:boolean,traceId?:string):Coverage{
  return hasStaticProperties||(traceId!==undefined&&PARTIAL_MAJOR_TRACE_IDS.has(traceId))?'partial':'reference';
}
export function lightConeCoverage(coneId:string,properties:Property[][]|undefined):Coverage{
  const hasStatic=(properties||[]).some(p=>propertyEffects(p,'audit').length>0);
  const conditional=rulesForSource('light_cone',coneId).length>0;
  return hasStatic||conditional?'partial':'reference';
}
export const COVERAGE_LABEL:Record<Coverage,string>={
  modelled:'Verified effects modelled',partial:'Some effects modelled',reference:'Reference data only'
};
