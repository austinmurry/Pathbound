import {evaluateEffect,type EffectDefinition,type Formula,type Recipient,type Channel} from './combatAdapter';
import type {CombatEffect} from './combatStats';
import type {GameData} from './hsrStats';
import type {DamageEffect} from './damagePreview';

export type TeamMember={id:string;name:string;trace_levels?:unknown;gameCharacterId?:string|null;ascension?:number|null};
export type TeamAbility={id:string;casterId:string;casterName:string;skillId:string;label:string;level:number;enabled:boolean;needsCasterSheet:boolean;majorTrace?:boolean;automatic?:boolean;activePoints?:number;ascendedRank?:1|2;ascendedEffect?:'sparxie_def'|'wave_speed';targetUnitId?:string;variant?:'hearty'|'irrepressible'};
export type TeamResult={effects:CombatEffect[];damageEffects:DamageEffect[];otherEffects:{source:string;description:string}[];warnings:string[]};
const canon=(v:string)=>{const n=v.toLowerCase().replace(/[^a-z0-9]/g,'');return n==='aha'?'aeonaha':n;};
export const TEAM_ABILITIES=[
  {characterId:'1217',skillId:'121703',label:'Huohuo · Ultimate ATK buff',type:'huohuo_ult',needsCasterSheet:false},
  {characterId:'1309',skillId:'130904',label:'Robin · Talent CRIT DMG buff',type:'robin_talent',needsCasterSheet:false},
  {characterId:'1309',skillId:'130903',label:'Robin · Ultimate Concerto ATK buff',type:'robin_ult',needsCasterSheet:true},
  {characterId:'1502',skillId:'150202',label:'Yao Guang · Skill Zone Elation buff',type:'yao_zone',needsCasterSheet:true},
  {characterId:'1502',skillId:'150203',label:'Yao Guang · Ultimate RES PEN',type:'yao_ult',needsCasterSheet:false},
  {characterId:'1502',skillId:'150220',label:'Yao Guang · Woe’s Whisper active',type:'yao_woe',needsCasterSheet:false},
  {characterId:'1511',skillId:'151104',label:'Aeon Aha · Talent CRIT DMG after Punchline threshold',type:'aha_talent',needsCasterSheet:false},
  {characterId:'8009',skillId:'800903',label:'Elation Trailblazer · Ultimate CRIT DMG',type:'tb_ult',needsCasterSheet:false},
  {characterId:'8010',skillId:'801003',label:'Elation Trailblazer · Ultimate CRIT DMG',type:'tb_ult',needsCasterSheet:false},
  {characterId:'8009',skillId:'800907',label:'Elation Trailblazer · Technique Elation',type:'tb_tech',needsCasterSheet:false},
  {characterId:'8010',skillId:'801007',label:'Elation Trailblazer · Technique Elation',type:'tb_tech',needsCasterSheet:false}
] as const;
export const TEAM_TRACES=[
 {characterId:'1501',skillId:'1501103',label:'Sparxie · Punchline CRIT DMG',type:'sparxie',automatic:true},
 {characterId:'1513',skillId:'1513102',label:'Waveflair · Team Elation (another Elation ally)',type:'wave_elation',automatic:true},
 {characterId:'1513',skillId:'1513103',label:'Waveflair · CRIT DMG after teammate attack',type:'wave_crit',automatic:false},
 {characterId:'1503',skillId:'1503102',label:'Pearl · Effect RES while holding Certified Banger',type:'pearl_res',automatic:false}
] as const;
type TeamTraceContext={punchline?:number;completeRoster?:boolean;ascendedRank?:1|2|null};
function resolveMemberCharacter(member:TeamMember,data:GameData){
 const matches=Object.values(data.characters).filter(c=>canon(c.name)===canon(member.name));
 return member.gameCharacterId?data.characters[member.gameCharacterId]:matches.length===1?matches[0]:undefined;
}
function traceUnlocked(member:TeamMember,id:string,data:GameData){
 const node=data.character_skill_trees?.[id],v=member.trace_levels&&typeof member.trace_levels==='object'?(member.trace_levels as Record<string,unknown>)[id]:undefined;
 const promotion=node?.levels?.[0]?.promotion;
 return typeof promotion==='number'&&typeof member.ascension==='number'&&Number.isInteger(member.ascension)&&member.ascension>=promotion&&(v===true||v===1||v==='true'||(!!v&&typeof v==='object'&&(v as Record<string,unknown>).unlocked===true))&&!!node?.params?.[0]?.length;
}
function recordedLevel(traceLevels:unknown,skillId:string,label:string,max:number):number{
  if(!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return 0;
  const values=traceLevels as Record<string,unknown>;
  const kind=label.includes('Talent')?'talent':label.includes('Ultimate')?'ultimate':label.includes('Skill')?'skill':'';
  const n=Number(values[skillId]??(kind?values[kind]:undefined));
  return Number.isInteger(n)&&n>=1&&n<=max?n:0;
}
export function getTeamAbilities(members:TeamMember[],data:GameData,saved:TeamAbility[],context:TeamTraceContext={}):TeamAbility[]{
  const found:TeamAbility[]=[];
  for(const member of members){
    const char=resolveMemberCharacter(member,data);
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
        enabled:old?.enabled===true,ascendedRank:def.type==='tb_ult'?context.ascendedRank??undefined:undefined,needsCasterSheet:def.needsCasterSheet,targetUnitId:members.some(m=>m.id===old?.targetUnitId)?old?.targetUnitId:undefined,variant:old?.variant
      });
    }
    if(context.ascendedRank&&context.completeRoster){
      const rank=context.ascendedRank;
      const add=(skillId:string,label:string,ascendedEffect:'sparxie_def'|'wave_speed')=>{
        if(data.character_skills[skillId]?.params?.[rank-1])found.push({id:member.id+':'+skillId,casterId:member.id,casterName:member.name,skillId,label,level:rank,enabled:true,needsCasterSheet:false,automatic:true,ascendedRank:rank,ascendedEffect});
      };
      if(char.id==='1501')add('150129','Sparxie · Ascended team DEF ignore','sparxie_def');
      const otherElation=members.filter(m=>m.id!==member.id&&resolveMemberCharacter(m,data)?.path?.toLowerCase()==='elation');
      if(char.id==='1513'&&otherElation.length===1&&resolveMemberCharacter(otherElation[0],data)?.id==='1511'&&char.skill_trees?.includes('1513102')&&traceUnlocked(member,'1513102',data))add('151329','Waveflair · Ascended team SPD','wave_speed');
    }
    for(const def of TEAM_TRACES){
      if(def.characterId!==char.id||!char.skill_trees?.includes(def.skillId)||!traceUnlocked(member,def.skillId,data))continue;
      if(def.type==='wave_elation'&&!members.some(m=>m.id!==member.id&&resolveMemberCharacter(m,data)?.path?.toLowerCase()==='elation'))continue;
      const old=saved.find(s=>s.casterId===member.id&&s.skillId===def.skillId);
      found.push({id:member.id+':'+def.skillId,casterId:member.id,casterName:member.name,skillId:def.skillId,label:def.label,level:1,enabled:def.automatic||old?.enabled===true,needsCasterSheet:false,majorTrace:true,automatic:def.automatic,activePoints:context.punchline});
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
    if(ability.ascendedEffect){
      const p=data.character_skills[ability.skillId]?.params?.[ability.ascendedRank===2?1:0];
      const value=ability.ascendedEffect==='sparxie_def'?p?.[0]:p?.[1];
      if(typeof value!=='number'||!Number.isFinite(value)||value<0){warnings.push(ability.label+': invalid Ascended coefficient.');continue;}
      if(ability.ascendedEffect==='sparxie_def')damageEffects.push({kind:'defIgnore',value:value*100,source:ability.label,target:'self'});
      else effects.push({stat:'SPD%',value:value*100,source:ability.label});
      continue;
    }
    const trace=TEAM_TRACES.find(x=>x.skillId===ability.skillId);
    if(trace){
      const p=data.character_skill_trees?.[trace.skillId]?.params?.[0];
      if(!ability.majorTrace||ability.level!==1||!p||!p.every(v=>Number.isFinite(v)&&v>=0)){warnings.push(ability.label+': unlocked trace data unavailable.');continue;}
      let value:number|undefined,stat:CombatEffect['stat'];
      switch(trace.type){
        case 'sparxie':{
          stat='CRIT DMG';const points=ability.activePoints;
          if(typeof points!=='number'||!Number.isFinite(points)||points<0){warnings.push(ability.label+': enter current team Punchline.');continue;}
          value=Math.min(p[1],points*p[0])*100;break;
        }
        case 'wave_elation':stat='Elation';value=(p[4]+(targetId===ability.casterId?p[0]:0))*100;break;
        case 'wave_crit':stat='CRIT DMG';value=p[1]*100;break;
        case 'pearl_res':stat='Effect RES';value=p[2]*100;break;
      }
      if(!Number.isFinite(value)){warnings.push(ability.label+': invalid trace coefficients.');continue;}
      if(value!==0)effects.push({stat,value,source:ability.label});
      continue;
    }
    const skill=data.character_skills[ability.skillId];
    const params=skill?.params?.[ability.level-1];
    if(!params){warnings.push(ability.label+': select a verified skill level before enabling.');continue;}
    const def=TEAM_ABILITIES.find(x=>x.skillId===ability.skillId);
    if(!def){warnings.push(ability.label+': unsupported ability.');continue;}
    const source=ability.casterName+' · '+skill.name+' Lv '+ability.level;
    let formula:Formula;let channel:Channel;let recipient:Recipient='allies';
    if(def.type==='tb_ult'&&!ability.targetUnitId){warnings.push(source+': select the designated ally.');continue;}
    if(def.type==='tb_ult'&&ability.targetUnitId!==targetId&&!ability.ascendedRank)continue;
    if(def.type==='tb_tech'&&!ability.variant){warnings.push(source+': select the actual Technique outcome.');continue;}
    switch(def.type){
      case 'huohuo_ult': formula={kind:'coefficient',index:1,multiplier:100};channel={kind:'stat',stat:'ATK%'};recipient='other_allies';break;
      case 'robin_talent': formula={kind:'coefficient',index:0,multiplier:100};channel={kind:'stat',stat:'CRIT DMG'};break;
      case 'robin_ult': formula={kind:'conversion',stat:'ATK',index:0,flatIndex:2};channel={kind:'stat',stat:'ATK'};recipient='allies';break;
      case 'yao_zone': formula={kind:'conversion',stat:'Elation',index:1};channel={kind:'stat',stat:'Elation'};break;
      case 'yao_ult': formula={kind:'coefficient',index:1,multiplier:100};channel={kind:'damage',stat:'resPen'};break;
      case 'yao_woe': formula={kind:'coefficient',index:2,multiplier:100};channel={kind:'damage',stat:'vulnerability'};break;
      case 'aha_talent': formula={kind:'coefficient',index:8,multiplier:100};channel={kind:'stat',stat:'CRIT DMG'};break;
      case 'tb_ult': {
        const extra=ability.ascendedRank?data.character_skills[def.characterId+'29']?.params?.[ability.ascendedRank-1]?.[0]:0;
        if(typeof extra!=='number'||!Number.isFinite(extra)){warnings.push(source+': Ascended coefficient unavailable.');continue;}
        formula={kind:'constant',value:(params[0]+extra)*100};channel={kind:'stat',stat:'CRIT DMG'};break;
      }
      case 'tb_tech': formula={kind:'coefficient',index:ability.variant==='hearty'?0:2,multiplier:100};channel={kind:'stat',stat:'Elation'};break;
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
      damageEffects.push({kind:channel.stat,value:result.value,source,target:channel.stat==='vulnerability'?'enemy':'self'});
      otherEffects.push({source,description:(channel.stat==='vulnerability'?'Enemy vulnerability':channel.stat==='defIgnore'?'DEF ignore':'All-Type RES PEN')+' +'+result.value.toFixed(1)+'% (damage preview, not sheet stats)'});
    }
  }
  return {effects,damageEffects,otherEffects,warnings};
}
export function readTeamAbilityState(input:unknown):TeamAbility[]{
  if(!Array.isArray(input))return [];
  return input.slice(0,64).flatMap(item=>{
    if(!item||typeof item!=='object'||Array.isArray(item))return [];
    const obj=item as Record<string,unknown>;
    if(typeof obj.casterId!=='string'||typeof obj.skillId!=='string'||!Number.isInteger(obj.level)||![...TEAM_ABILITIES,...TEAM_TRACES].some(x=>x.skillId===obj.skillId))return [];
    return [{id:obj.casterId+':'+obj.skillId,casterId:obj.casterId,casterName:'',skillId:obj.skillId,label:'',level:Number(obj.level),enabled:obj.enabled===true,needsCasterSheet:false,targetUnitId:typeof obj.targetUnitId==='string'?obj.targetUnitId:undefined,variant:obj.variant==='hearty'||obj.variant==='irrepressible'?obj.variant:undefined}];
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
