/**
 * Audited, opt-in HSR combat action templates. This is not a turn scheduler:
 * the user supplies explicit statuses, targeting, and activation conditions.
 * Every coefficient is read at the recorded skill level from the pinned
 * catalogue, never guessed from ability-description prose.
 */
import type {GameData} from './hsrStats';
import type {DamageScenario} from './damagePreview';
import type {Trigger} from './combatAdapter';
export type MechanicId=
  'evanesciaUltimate'|'evanesciaFox'|'evanesciaElation'|
  'ahaUltimate'|'yaoGreatBoon'|'kafkaSkill'|'kafkaUltimate'|
  'blackSwanArcana'|'hysilensZone';
export type MechanicTemplate={
  id:MechanicId;characterId:string;title:string;skillId:string;
  description:string;
};
export const MECHANIC_TEMPLATES:readonly MechanicTemplate[]=[
  {id:'evanesciaUltimate',characterId:'1505',title:'Evanescia · Ultimate (six damage instances)',skillId:'150503',description:'One area hit followed by five random-target hits. Single-target totals assume all random hits choose the inspected enemy.'},
  {id:'evanesciaFox',characterId:'1505',title:'Evanescia · Master Fox follow-up',skillId:'150504',description:'Triggers only at 240 accumulated Energy. One ordinary area-damage instance per inspected target.'},
  {id:'evanesciaElation',characterId:'1505',title:'Evanescia · Skill additional Elation',skillId:'150504',description:'An extra Certified-Banger-enabled Elation instance, not ordinary Physical DMG.'},
  {id:'ahaUltimate',characterId:'1511',title:'Aeon ★ Aha · Ultimate Elation instances',skillId:'151103',description:'One area Elation hit, then five random-target Elation hits; selected-target totals assume all random hits land there.'},
  {id:'yaoGreatBoon',characterId:'1502',title:'Yao Guang · Great Boon follow-up event',skillId:'150204',description:'Requires Certified Banger; one Elation event after an ally attacks, plus one if that attack consumes Skill Points.'},
  {id:'kafkaSkill',characterId:'1005',title:'Kafka · Skill and DoT detonation',skillId:'100502',description:'Primary and adjacent direct hits, plus a detonation of each DoT on the primary target.'},
  {id:'kafkaUltimate',characterId:'1005',title:'Kafka · Ultimate and Shock detonation',skillId:'100503',description:'One area direct hit, plus a Shock detonation. Does not auto-create other DoT stacks.'},
  {id:'blackSwanArcana',characterId:'1307',title:'Black Swan · Arcana start-of-turn tick',skillId:'130704',description:'Stack-based main Wind DoT, conditional adjacent splash at 3+ and DEF ignore at 7+.'},
  {id:'hysilensZone',characterId:'1410',title:'Hysilens · Ultimate Zone DoT triggers',skillId:'141003',description:'One Physical DoT proc per eligible Zone trigger; limited by the skill trigger cap.'}
];
export type MechanicSettings={
  certifiedBanger:boolean;
  certifiedBangerPoints:number;
  punchline:number;
  merrymakeBonus:number;
  energyAccumulated:number;
  skillPointSpent:boolean;
  dotTickDamage:number;
  dotCount:number;
  arcanaStacks:number;
  epiphany:boolean;
  adjacentTargets:number;
  zoneTriggers:number;
  enableAbility:boolean;
};
export const DEFAULT_MECHANIC_SETTINGS:MechanicSettings={
  certifiedBanger:false,certifiedBangerPoints:0,punchline:0,merrymakeBonus:0,
  energyAccumulated:0,skillPointSpent:false,dotTickDamage:0,dotCount:1,
  arcanaStacks:1,epiphany:false,adjacentTargets:0,zoneTriggers:0,
  enableAbility:false
};
export type MechanicEvent=import('./combatAdapter').ActionPacket;
export type MechanicSequence={
  title:string;events:MechanicEvent[];notes:string[];
  nextArcanaStacks?:number;
};
const valid=(n:number)=>typeof n==='number'&&Number.isFinite(n);
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function sanitizeMechanicSettings(value:unknown):MechanicSettings{
  const result={...DEFAULT_MECHANIC_SETTINGS};
  if(!value||typeof value!=='object'||Array.isArray(value))return result;
  const v=value as Record<string,unknown>;
  for(const k of ['certifiedBanger','epiphany','skillPointSpent','enableAbility'] as const)result[k]=v[k]===true;
  for(const k of ['certifiedBangerPoints','punchline','merrymakeBonus','energyAccumulated','dotTickDamage','dotCount','arcanaStacks','adjacentTargets','zoneTriggers'] as const)
    if(typeof v[k]==='number'&&valid(v[k] as number))result[k]=v[k] as number;
  for(const k of ['certifiedBangerPoints','punchline','energyAccumulated','dotTickDamage'] as const)result[k]=clamp(result[k],0,100000);
  result.merrymakeBonus=clamp(result.merrymakeBonus,-100,1000);
  for(const k of ['dotCount','arcanaStacks','adjacentTargets','zoneTriggers'] as const)result[k]=clamp(Math.round(result[k]),0,100);
  return result;
}
function lookupSkillLevel(levels:unknown,id:string,skills:GameData['character_skills']):{level:number;params:number[]}|null{
  if(!levels||typeof levels!=='object'||Array.isArray(levels))return null;
  const raw=(levels as Record<string,unknown>)[id];
  const level=Number(raw);
  if(!Number.isInteger(level)||level<1)return null;
  const params=skills[id]?.params?.[level-1];
  if(!params)return null;
  return {level,params};
}
export function getMechanicTemplates(characterId:string):MechanicTemplate[]{
  return MECHANIC_TEMPLATES.filter(x=>x.characterId===characterId);
}
export function buildMechanicSequence(input:{
  mechanicId:string;characterId:string;traceLevels:unknown;
  skills:GameData['character_skills'];settings:MechanicSettings;
}):MechanicSequence|null{
  const template=MECHANIC_TEMPLATES.find(x=>x.id===input.mechanicId&&x.characterId===input.characterId);
  if(!template)return null;
  const skill=lookupSkillLevel(input.traceLevels,template.skillId,input.skills);
  if(!skill)return {title:template.title,events:[],notes:['Record the actual '+template.title+' skill level in Character Progression. Unrecorded levels are not assumed.']};
  const p=skill.params,settings=sanitizeMechanicSettings(input.settings);
  const out:MechanicSequence={title:template.title,events:[],notes:['Using '+template.skillId+' at recorded Lv '+skill.level+'. '+template.description]};
  const trigger:Trigger=template.id==='blackSwanArcana'?'dot_tick':template.id==='evanesciaFox'?'follow_up':template.id==='yaoGreatBoon'||template.id==='hysilensZone'?'attack':template.id.endsWith('Ultimate')?'ultimate':'skill';
  const add=(label:string,kind:MechanicEvent['kind'],param:number,element:MechanicEvent['element'],scaling:MechanicEvent['scalingStat'],...args:[]|[count:number,other?:Partial<MechanicEvent>])=>{
    // An omitted argument means a single hit; an explicitly supplied but missing indexed count is invalid.
    const count=args.length===0?1:args[0];
    const other=args[1]??{};
    if(!valid(param)||param<0||!Number.isInteger(count)||count<1){
      out.notes.push(label+': invalid or missing coefficient/hit count; instance unavailable.');return;
    }
    out.events.push({label,kind,coefficient:Math.round(param*10000)/100,count,element,scalingStat:scaling,
      target:'inspected',order:out.events.length,trigger,
      source:{characterId:template.characterId,formId:template.characterId,abilityId:template.skillId,actionId:template.id,level:skill.level},...other});
  };
  if(!settings.enableAbility){out.notes.push('Activation is off; no damage is applied.');return out;}
  switch(template.id){
    case 'evanesciaUltimate':
      add('Ultimate · area hit on inspected target','direct',p[0],'Physical','ATK');
      add('Ultimate · random-target hits (all assigned to inspected target)','direct',p[2],'Physical','ATK',p[1]);
      out.notes.push('Actual target allocation is random: this is an all-five-hits-land-here scenario, not a guaranteed outcome.');
      break;
    case 'evanesciaFox':
      if(!valid(p[2])||p[2]<=0)out.notes.push('Master Fox trigger threshold unavailable.');
      else if(settings.energyAccumulated<Number(p[2]))out.notes.push('Master Fox does not trigger until '+p[2]+' accumulated Energy.');
      else add('Master Fox · follow-up area hit','direct',p[0],'Physical','ATK',1,{isFollowUp:true});
      break;
    case 'evanesciaElation':
      if(!settings.certifiedBanger)out.notes.push('Certified Banger is required for this additional Elation damage.');
      else add('Skill · additional Physical Elation','elation',p[6],'Physical','none',1,{usingBanger:true});
      break;
    case 'ahaUltimate':
      add('Ultimate · area Elation hit','elation',p[1],'Quantum','none',1,{usingBanger:true});
      add('Ultimate · random-target Elation hits (all on inspected target)','elation',p[3],'Quantum','none',p[2],{usingBanger:true});
      out.notes.push('Uses Aha’s own Certified Banger points; random hits are not guaranteed to strike the inspected enemy.');
      break;
    case 'yaoGreatBoon':
      if(!settings.certifiedBanger)out.notes.push('Great Boon requires Yao Guang to hold Certified Banger.');
      else add('Great Boon · extra Elation after ally attack','elation',p[0],'Physical','none',settings.skillPointSpent?2:1,{usingBanger:true});
      out.notes.push('One boon per normal ally attack; SP-consuming attack adds one. This preview assumes a Physical triggering attack with Elation no higher than Yao Guang’s; other attacker elements, stats and inheritance are not validated. It does not recursively trigger itself.');
      break;
    case 'kafkaSkill':
      add('Skill · direct Lightning hit','direct',p[0],'Lightning','ATK');
      if(settings.adjacentTargets>0)add('Skill · adjacent Lightning hit','direct',p[2],'Lightning','ATK',Math.min(2,settings.adjacentTargets),{target:'adjacent'});
      if(settings.dotTickDamage>0&&settings.dotCount>0)add('Skill · existing DoT detonations','detonation',p[1],'Lightning','none',settings.dotCount);
      else out.notes.push('No existing DoT ticks supplied: detonation omitted.');
      break;
    case 'kafkaUltimate':
      add('Ultimate · direct Lightning area hit','direct',p[0],'Lightning','ATK');
      // Kafka Ultimate applies its own Shock before immediately triggering it.
      add('Ultimate · Shock detonation','dot',p[3]*p[4],'Lightning','ATK');
      out.notes.push('Conditional on the Ultimate Shock being successfully applied. Uses its recorded coefficient; existing different Shock sources and application probability are not simulated.');
      break;
    case 'blackSwanArcana':{
      if(![p[0],p[2],p[3],p[4],p[5],p[6],p[7]].every(valid)||!Number.isInteger(p[7])||p[7]<1){out.notes.push('Arcana coefficients or stack limit unavailable.');break;}
      const stacks=clamp(settings.arcanaStacks,1,p[7]);
      const tick=p[0]+Math.max(0,stacks-1)*p[2];
      add('Arcana · main start-of-turn Wind DoT','dot',tick,'Wind','ATK',1,{defIgnoreBonus:stacks>=p[5]?p[6]*100:0});
      if(stacks>=p[3]&&settings.adjacentTargets>0)add('Arcana · each adjacent enemy','dot',p[4],'Wind','ATK',Math.min(2,settings.adjacentTargets),{target:'adjacent',defIgnoreBonus:stacks>=p[5]?p[6]*100:0});
      out.nextArcanaStacks=settings.epiphany?stacks:1;
      out.notes.push('Arcana target stacks '+stacks+' → '+out.nextArcanaStacks+' after the start-of-turn tick.'+(stacks>=p[5]?' DEF ignore is active.':''));
      out.notes.push('Adjacent-target splashes are counted as separate targets; they are not damage dealt to the main enemy.');
      break;
    }
    case 'hysilensZone':{
      if(!Number.isInteger(p[4])||p[4]<1){out.notes.push('Zone trigger cap unavailable.');break;}
      const count=Math.min(settings.zoneTriggers,p[4]);
      if(count===0){out.notes.push('No eligible Zone triggers supplied.');break;}
      add('Zone · Physical DoT on inspected enemy','dot',p[3],'Physical','ATK',count);
      out.notes.push('Zone trigger count is user-specified and capped at '+p[4]+'. Timing, DoT application chance and separate statuses are not automatically simulated.');
      break;
    }
  }
  return out;
}
