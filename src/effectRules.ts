import {evaluateEffect,type EffectDefinition,type Formula} from './combatAdapter';
/**
 * PATHBOUND declarative combat effect rules.
 *
 * Each modelled trigger has explicit activation, source eligibility,
 * coefficient/stacking semantics and a target. The catalogue's descriptive
 * text is *never* executed or guessed into a combat effect.
 */
export type RuleStat =
  'HP%'|'HP'|'ATK%'|'ATK'|'DEF%'|'DEF'|'SPD%'|'SPD'|
  'CRIT Rate'|'CRIT DMG'|'Effect Hit Rate'|'Effect RES'|'Break Effect'|
  'Outgoing Healing Boost'|'Energy Regeneration Rate'|'Physical DMG'|
  'Fire DMG'|'Ice DMG'|'Lightning DMG'|'Wind DMG'|'Quantum DMG'|
  'Imaginary DMG'|'Elation';
export type RuleCondition='longevousStacks'|'pioneerTriggered'|'izumoSamePath'|
  'bananaSummon'|'onlySilenceFewEnemies'|'cruisingLowHp'|'cruisingDefeat';
export type RuleScope='self'|'allies'|'target';
export type RuleOperation='flat'|'stacked'|'coefficient';
export type Rule={
  id:string;
  source:'relic'|'light_cone';
  sourceId:string;
  legacyName?:string;
  title:string;
  requiredPieces?:2|4;
  condition:RuleCondition;
  stat:RuleStat;
  scope:RuleScope;
  operation:RuleOperation;
  value?:number;
  perStack?:number;
  maxStacks?:number;
  coefficientIndex?:number;
  coefficientMultiplier?:number;
  duration?:string;
  note?:string;
};
export type RuleContext={
  sets:string[];
  conditions:Partial<Record<RuleCondition,boolean|number>>;
  lightConeId?:string|null;
  lightConePathEligible?:boolean;
  superimposition?:number|null;
  lightConeRanks?:Record<string,{params?:number[][]}>;
};
export type AppliedRule={
  id:string;source:string;stat:RuleStat;value:number;scope:RuleScope;
  duration?:string;
};
const compact=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
export const COMBAT_RULES:ReadonlyArray<Readonly<Rule>>=[
  {
    id:'relic:longevous:stacks',source:'relic',sourceId:'113',legacyName:'Longevous Disciple',
    title:'Longevous Disciple: active stacks',requiredPieces:4,
    condition:'longevousStacks',stat:'CRIT Rate',scope:'self',
    operation:'stacked',perStack:8,maxStacks:2,duration:'2 turns'
  },
  {
    id:'relic:pioneer:proc',source:'relic',sourceId:'117',legacyName:'Pioneer Diver of Dead Waters',
    title:'Pioneer: triggered 4-piece CRIT bonus',requiredPieces:4,
    condition:'pioneerTriggered',stat:'CRIT Rate',scope:'self',
    operation:'flat',value:4,duration:'1 turn',
    note:'Additional CRIT Rate when the 4-piece static property is doubled'
  },
  {
    id:'relic:izumo:same-path',source:'relic',sourceId:'314',legacyName:'Izumo Gensei and Takama Divine Realm',
    title:'Izumo: another ally shares the Path',requiredPieces:2,
    condition:'izumoSamePath',stat:'CRIT Rate',scope:'self',
    operation:'flat',value:12
  },
  {
    id:'relic:banana:summon',source:'relic',sourceId:'318',legacyName:'The Wondrous BananAmusement Park',
    title:'BananAmusement: summon present',requiredPieces:2,
    condition:'bananaSummon',stat:'CRIT DMG',scope:'self',
    operation:'flat',value:32
  },
  {
    id:'cone:21003:few-enemies',source:'light_cone',sourceId:'21003',
    title:'Only Silence Remains: ≤2 enemies',condition:'onlySilenceFewEnemies',
    stat:'CRIT Rate',scope:'self',operation:'coefficient',
    coefficientIndex:1,coefficientMultiplier:100
  },
  {
    id:'cone:24001:low-hp',source:'light_cone',sourceId:'24001',
    title:'Cruising in the Stellar Sea: target HP ≤50%',condition:'cruisingLowHp',
    stat:'CRIT Rate',scope:'self',operation:'coefficient',
    coefficientIndex:2,coefficientMultiplier:100
  },
  {
    id:'cone:24001:defeat',source:'light_cone',sourceId:'24001',
    title:'Cruising in the Stellar Sea: after defeating enemy (2 turns)',
    condition:'cruisingDefeat',stat:'ATK%',scope:'self',
    operation:'coefficient',coefficientIndex:3,coefficientMultiplier:100,
    duration:'2 turns'
  }
];
export function rulesForSource(source:'relic'|'light_cone',id:string):Rule[]{
  return COMBAT_RULES.filter(r=>r.source===source&&(compact(r.sourceId)===compact(id)||(r.legacyName!==undefined&&compact(r.legacyName)===compact(id))));
}
export function evaluateRulesDetailed(context:RuleContext,rules:ReadonlyArray<Readonly<Rule>>=COMBAT_RULES):{applied:AppliedRule[];diagnostics:string[]}{
  const setCounts=new Map<string,number>();
  for(const set of context.sets){const id=compact(set);setCounts.set(id,(setCounts.get(id)||0)+1);}
  const applied:AppliedRule[]=[];
  const diagnostics:string[]=[];
  for(const rule of rules){
    let eligible=false;
    if(rule.source==='relic')eligible=((setCounts.get(compact(rule.sourceId))||0)+(rule.legacyName?setCounts.get(compact(rule.legacyName))||0:0))>=(rule.requiredPieces||2);
    else eligible=context.lightConePathEligible!==false&&context.lightConeId===rule.sourceId;
    if(!eligible)continue;
    const trigger=context.conditions[rule.condition];
    const s=context.superimposition;
    const rank=Number.isInteger(s)&&s!==null&&s!==undefined&&s>=1&&s<=5
      ?context.lightConeRanks?.[rule.sourceId]?.params?.[s-1]:undefined;
    const formula:Formula=rule.operation==='flat'?{kind:'constant',value:rule.value??NaN}:
      rule.operation==='stacked'?{kind:'per_stack',value:rule.perStack??NaN}:
      {kind:'coefficient',index:rule.coefficientIndex??-1,multiplier:rule.coefficientMultiplier??1};
    const definition:EffectDefinition={
      id:rule.id,label:rule.title,source:{kind:rule.source,id:rule.sourceId,rank:s??undefined},
      trigger:'scenario',recipient:rule.scope==='self'?'self':rule.scope==='allies'?'allies':'enemy',
      channel:{kind:'stat',stat:rule.stat},formula,validation:'verified',condition:rule.condition,
      stacking:{max:rule.maxStacks??1,mode:'replace',refresh:'reset'},lifetime:{kind:'scenario'},sampling:'snapshot',order:0
    };
    const result=evaluateEffect(definition,{sourceUnitId:'owner',targetUnitId:'owner',targetSide:'ally',event:'scenario',
      conditions:context.conditions,coefficients:rank,stacks:rule.operation==='stacked'?(typeof trigger==='number'?trigger:0):1});
    if(result.status==='invalid'||result.status==='unsupported')diagnostics.push(rule.title+': '+result.reason);
    if(result.status==='applied')applied.push({id:rule.id,source:rule.title,stat:rule.stat,value:result.value,scope:rule.scope,duration:rule.duration});
  }
  return {applied,diagnostics};
}
export function evaluateRules(context:RuleContext,rules:ReadonlyArray<Readonly<Rule>>=COMBAT_RULES):AppliedRule[]{
  return evaluateRulesDetailed(context,rules).applied;
}
