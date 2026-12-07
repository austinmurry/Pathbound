import {evaluateEffect,type EffectDefinition,type Formula,type Recipient,type Channel} from './combatAdapter';
import type {CombatEffect} from './combatStats';
import type {GameData} from './hsrStats';
import type {DamageEffect} from './damagePreview';

export type TeamMember={id:string;name:string;trace_levels?:unknown;gameCharacterId?:string|null};
export type TeamAbility={id:string;casterId:string;casterName:string;skillId:string;label:string;level:number;enabled:boolean;needsCasterSheet:boolean};
export type TeamResult={effects:CombatEffect[];damageEffects:DamageEffect[];otherEffects:{source:string;description:string}[];warnings:string[]};
const canon=(v:string)=>{const n=v.toLowerCase().replace(/[^a-z0-9]/g,'');return n==='aha'?'aeonaha':n;};
export const TEAM_ABILITIES=[
  {characterId:'1217',skillId:'121703',label:'Huohuo · Ultimate ATK buff',type:'huohuo_ult',needsCasterSheet:false},
  {characterId:'1309',skillId:'130904',label:'Robin · Talent CRIT DMG buff',type:'robin_talent',needsCasterSheet:false},
  {characterId:'1309',skillId:'130903',label:'Robin · Ultimate Concerto ATK buff',type:'robin_ult',needsCasterSheet:true},
  {characterId:'1502',skillId:'150202',label:'Yao Guang · Skill Zone Elation buff',type:'yao_zone',needsCasterSheet:true},
  {characterId:'1502',skillId:'150203',label:'Yao Guang · Ultimate RES PEN',type:'yao_ult',needsCasterSheet:false}
] as const;
function recordedLevel(traceLevels:unknown,skillId:string,label:string,max:number):number{
  if(!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return 0;
  const values=traceLevels as Record<string,unknown>;
  const kind=label.includes('Talent')?'talent':label.includes('Ultimate')?'ultimate':label.includes('Skill')?'skill':'';
  const n=Number(values[skillId]??(kind?values[kind]:undefined));
  return Number.isInteger(n)&&n>=1&&n<=max?n:0;
}
export function getTeamAbilities(members:TeamMember[],data:GameData,saved:TeamAbility[]):TeamAbility[]{
  const found:TeamAbility[]=[];
  for(const member of members){
    const matches=Object.values(data.characters).filter(c=>canon(c.name)===canon(member.name));
    const char=member.gameCharacterId?data.characters[member.gameCharacterId]:matches.length===1?matches[0]:undefined;
    if(!char)continue;
    for(const def of TEAM_ABILITIES){
      if(def.characterId!==char.id)continue;
      const old=saved.find(s=>s.casterId===member.id&&s.skillId===def.skillId);
      const skill=data.character_skills[def.skillId];
      if(!skill?.params?.length)continue;
      const max=skill.params.length;
      found.push({
        id:member.id+':'+def.skillId,casterId:member.id,casterName:member.name,
        skillId:def.skillId,label:def.label,level:old?.level&&Number.isInteger(old.level)&&old.level>=1&&old.level<=max?old.level:recordedLevel(member.trace_levels,def.skillId,def.label,max),
        enabled:old?.enabled===true,needsCasterSheet:def.needsCasterSheet
      });
    }
  }
  return found;
}
export function calculateTeamEffects(args:{
  targetId:string;abilities:TeamAbility[];data:GameData;
  casterStats:Record<string,{ATK?:number;Elation?:number}>;
}):TeamResult{
  const {targetId,abilities,data,casterStats}=args;
  const effects:CombatEffect[]=[];const damageEffects:DamageEffect[]=[];const otherEffects:TeamResult['otherEffects']=[];const warnings:string[]=[];
  const seen=new Set<string>();
  for(const ability of abilities){
    if(!ability.enabled)continue;
    const key=JSON.stringify([ability.casterId,ability.skillId]);
    if(seen.has(key)){warnings.push(ability.label+': duplicate active ability excluded.');continue;}
    seen.add(key);
    const skill=data.character_skills[ability.skillId];
    const params=skill?.params?.[ability.level-1];
    if(!params){warnings.push(ability.label+': select a verified skill level before enabling.');continue;}
    const def=TEAM_ABILITIES.find(x=>x.skillId===ability.skillId);
    if(!def){warnings.push(ability.label+': unsupported ability.');continue;}
    const source=ability.casterName+' · '+skill.name+' Lv '+ability.level;
    let formula:Formula;let channel:Channel;let recipient:Recipient='allies';
    switch(def.type){
      case 'huohuo_ult': formula={kind:'coefficient',index:1,multiplier:100};channel={kind:'stat',stat:'ATK%'};recipient='other_allies';break;
      case 'robin_talent': formula={kind:'coefficient',index:0,multiplier:100};channel={kind:'stat',stat:'CRIT DMG'};break;
      case 'robin_ult': formula={kind:'conversion',stat:'ATK',index:0,flatIndex:2};channel={kind:'stat',stat:'ATK'};recipient='allies';break;
      case 'yao_zone': formula={kind:'conversion',stat:'Elation',index:1};channel={kind:'stat',stat:'Elation'};break;
      case 'yao_ult': formula={kind:'coefficient',index:1,multiplier:100};channel={kind:'damage',stat:'resPen'};break;
    }
    const stats=casterStats[ability.casterId];
    const definition:EffectDefinition={id:ability.id,label:source,source:{kind:'character',id:def.characterId,characterId:def.characterId,abilityId:def.skillId},
      trigger:'scenario',recipient,channel,formula,validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'scenario'},sampling:'snapshot',order:0};
    const result=evaluateEffect(definition,{sourceUnitId:ability.casterId,targetUnitId:targetId,targetSide:'ally',event:'scenario',
      sourceCharacterId:def.characterId,coefficients:params,sourceStats:stats,
      eligible:def.type!=='yao_zone'||(typeof stats?.Elation==='number'&&Number.isFinite(stats.Elation)&&stats.Elation>=0)});
    if(def.type==='yao_zone'&&!(typeof stats?.Elation==='number'&&Number.isFinite(stats.Elation)&&stats.Elation>=0)){warnings.push(source+': Yao Guang must have a valid nonnegative pre-Zone Elation stat for her Zone bonus.');continue;}
    if(result.status==='invalid'||result.status==='unsupported'){warnings.push(source+': '+result.reason);continue;}
    if(result.status!=='applied')continue;
    if(channel.kind==='stat')effects.push({stat:channel.stat,value:result.value,source});
    else{
      damageEffects.push({kind:channel.stat,value:result.value,source,target:'self'});
      otherEffects.push({source,description:'All-Type RES PEN +'+result.value.toFixed(1)+'% (applied to direct-hit damage preview, not sheet stats)'});
    }
  }
  return {effects,damageEffects,otherEffects,warnings};
}
export function readTeamAbilityState(input:unknown):TeamAbility[]{
  if(!Array.isArray(input))return [];
  return input.slice(0,24).flatMap(item=>{
    if(!item||typeof item!=='object'||Array.isArray(item))return [];
    const obj=item as Record<string,unknown>;
    if(typeof obj.casterId!=='string'||typeof obj.skillId!=='string'||!Number.isInteger(obj.level)||!TEAM_ABILITIES.some(x=>x.skillId===obj.skillId))return [];
    return [{id:obj.casterId+':'+obj.skillId,casterId:obj.casterId,casterName:'',skillId:obj.skillId,label:'',level:Number(obj.level),enabled:obj.enabled===true,needsCasterSheet:false}];
  });
}
export function resolveTeamMembers(raw:unknown,characters:TeamMember[]):TeamMember[]{
  if(!Array.isArray(raw))return [];
  return raw.slice(0,8).flatMap(item=>{
    const text=typeof item==='string'?item:(item&&typeof item==='object'&&!Array.isArray(item)?String((item as Record<string,unknown>).id||(item as Record<string,unknown>).name||''):'');
    const exact=characters.find(x=>x.id===text);
    const matches=characters.filter(x=>canon(x.name)===canon(text));
    const c=exact??(matches.length===1?matches[0]:undefined);
    return c?[c]:[];
  }).filter((x,i,items)=>items.findIndex(y=>y.id===x.id)===i);
}

export function unresolvedTeamMembers(raw:unknown,characters:TeamMember[]):string[]{
 if(!Array.isArray(raw))return [];
 return raw.slice(0,8).filter(m=>resolveTeamMembers([m],characters).length===0).map(m=>typeof m==='string'?m:m&&typeof m==='object'?String(m.name??m.id??'Unknown member'):'Unknown member');
}
