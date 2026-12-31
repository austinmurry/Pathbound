/**
 * Audited, opt-in HSR combat action templates. This is not a turn scheduler:
 * the user supplies explicit statuses, targeting, and activation conditions.
 * Every coefficient is read at the recorded skill level from the pinned
 * catalogue, never guessed from ability-description prose.
 */
import type {GameData} from './hsrStats';
import type {DamageScenario} from './damagePreview';
import type {Trigger} from './combatAdapter';
export type MechanicId='pearlElationSkill'|'sw999ElationSkill'|'tb8009Ultimate'|'tb8010Ultimate'|'pearlSkill'|'pearlRepellency'|'sw999EnhancedBasic'|'sw999Loot'|'waveflairFervor'|'sparxieUltimate'|
  'evanesciaUltimate'|'evanesciaFox'|'evanesciaElation'|
  'ahaUltimate'|'yaoGreatBoon'|'kafkaSkill'|'kafkaUltimate'|
  'blackSwanArcana'|'hysilensZone'|'evanesciaBasic'|'evanesciaSkill'|'evanesciaElationSkill'|'yaoBasic'|'yaoElationSkill'|'ahaBasic'|'ahaSkill'|'ahaElationSkill'|"sparxieBasic"|"sparxieEnhanced"|"sparxieElationSkill"|"pearlBasic"|"pearlWave"|"pearlNight"|"sw999Basic"|"sw999Skill"|"sw999EnhancedElation"|"waveflairBasic"|"waveflairSkill"|"waveflairUltimate"|"waveflairElationSkill"|"waveflairEnhancedElation"|"tb8009Basic"|"tb8009Skill"|"tb8009ElationSkill"|"tb8010Basic"|"tb8010Skill"|"tb8010ElationSkill";
export type MechanicTemplate={
  id:MechanicId;characterId:string;title:string;skillId:string;
  description:string;
};
type IndexedAction=MechanicTemplate & {element:MechanicEvent['element'];kind:'direct'|'elation';index:number;scaling?:'ATK'|'DEF';adjacent?:number;bounceIndex?:number;bounceCount?:number;primaryCount?:number;splitIndex?:number;talentSkill?:string;talentIndex?:number;ownTalent?:number;fervorIndex?:number};
const INDEXED_ACTIONS:readonly IndexedAction[]=[
  {
    "id": "sparxieBasic",
    "characterId": "1501",
    "skillId": "150101",
    "title": "Sparxie · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Fire",
    "kind": "direct",
    "index": 0
  },
  {
    "id": "sparxieEnhanced",
    "characterId": "1501",
    "skillId": "150108",
    "title": "Sparxie · Enhanced Basic",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Fire",
    "kind": "direct",
    "index": 0,
    "adjacent": 1
  },
  {
    "id": "sparxieElationSkill",
    "characterId": "1501",
    "skillId": "150120",
    "title": "Sparxie · Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Fire",
    "kind": "elation",
    "index": 1,
    "bounceIndex": 0,
    "bounceCount": 2
  },
  {
    "id": "pearlBasic",
    "characterId": "1503",
    "skillId": "150301",
    "title": "Pearl · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Ice",
    "kind": "direct",
    "index": 0,
    "scaling": "DEF"
  },
  {
    "id": "pearlWave",
    "characterId": "1503",
    "skillId": "150310",
    "title": "Pearl · Enhanced Basic (Great Wave)",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Ice",
    "kind": "direct",
    "index": 0,
    "scaling": "DEF"
  },
  {
    "id": "pearlNight",
    "characterId": "1503",
    "skillId": "150308",
    "title": "Pearl · Enhanced Basic (Starry Night)",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Ice",
    "kind": "direct",
    "index": 0,
    "scaling": "DEF",
    "ownTalent": 4
  },
  {
    "id": "sw999Basic",
    "characterId": "1506",
    "skillId": "150601",
    "title": "Silver Wolf LV.999 · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Imaginary",
    "kind": "direct",
    "index": 0,
    "talentSkill": "150604",
    "talentIndex": 2
  },
  {
    "id": "sw999Skill",
    "characterId": "1506",
    "skillId": "150602",
    "title": "Silver Wolf LV.999 · Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Imaginary",
    "kind": "direct",
    "index": 0,
    "talentSkill": "150604",
    "talentIndex": 2
  },
  {
    "id": "sw999EnhancedElation",
    "characterId": "1506",
    "skillId": "150621",
    "title": "Silver Wolf LV.999 · Enhanced Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Imaginary",
    "kind": "elation",
    "index": 0,
    "primaryCount": 1
  },
  {
    "id": "waveflairBasic",
    "characterId": "1513",
    "skillId": "151301",
    "title": "Aventurine Waveflair · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Quantum",
    "kind": "direct",
    "index": 0
  },
  {
    "id": "waveflairSkill",
    "characterId": "1513",
    "skillId": "151302",
    "title": "Aventurine Waveflair · Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Quantum",
    "kind": "direct",
    "index": 0,
    "talentSkill": "151304",
    "talentIndex": 1
  },
  {
    "id": "waveflairUltimate",
    "characterId": "1513",
    "skillId": "151303",
    "title": "Aventurine Waveflair · Ultimate",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Quantum",
    "kind": "direct",
    "index": 0,
    "talentSkill": "151304",
    "talentIndex": 2
  },
  {
    "id": "waveflairElationSkill",
    "characterId": "1513",
    "skillId": "151320",
    "title": "Aventurine Waveflair · Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Quantum",
    "kind": "elation",
    "index": 0,
    "bounceIndex": 2,
    "bounceCount": 1
  },
  {
    "id": "waveflairEnhancedElation",
    "characterId": "1513",
    "skillId": "151321",
    "title": "Aventurine Waveflair · Enhanced Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Quantum",
    "kind": "elation",
    "index": 0,
    "bounceIndex": 3,
    "bounceCount": 2,
    "fervorIndex": 1
  },
  {
    "id": "tb8009Basic",
    "characterId": "8009",
    "skillId": "800901",
    "title": "Elation Trailblazer · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "direct",
    "index": 0
  },
  {
    "id": "tb8009Skill",
    "characterId": "8009",
    "skillId": "800902",
    "title": "Elation Trailblazer · Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "direct",
    "index": 0,
    "talentSkill": "800904",
    "talentIndex": 2
  },
  {
    "id": "tb8009ElationSkill",
    "characterId": "8009",
    "skillId": "800920",
    "title": "Elation Trailblazer · Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "elation",
    "index": 1,
    "primaryCount": 0,
    "splitIndex": 2
  },
  {
    "id": "tb8010Basic",
    "characterId": "8010",
    "skillId": "801001",
    "title": "Elation Trailblazer · Basic ATK",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "direct",
    "index": 0
  },
  {
    "id": "tb8010Skill",
    "characterId": "8010",
    "skillId": "801002",
    "title": "Elation Trailblazer · Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "direct",
    "index": 0,
    "talentSkill": "801004",
    "talentIndex": 2
  },
  {
    "id": "tb8010ElationSkill",
    "characterId": "8010",
    "skillId": "801020",
    "title": "Elation Trailblazer · Elation Skill",
    "description": "Explicit inspected-target scenario; resource generation and automatic trigger timing excluded.",
    "element": "Lightning",
    "kind": "elation",
    "index": 1,
    "primaryCount": 0,
    "splitIndex": 2
  }
];
export const MECHANIC_TEMPLATES:readonly MechanicTemplate[]=[
  ...INDEXED_ACTIONS,
  {id:'tb8009Ultimate',characterId:'8009',skillId:'800903',title:'Elation Trailblazer · targeted Ultimate',description:'Selected ally buff and explicit triggered Elation Skill.'},
  {id:'tb8010Ultimate',characterId:'8010',skillId:'801003',title:'Elation Trailblazer · targeted Ultimate',description:'Selected ally buff and explicit triggered Elation Skill.'},
  {id:'pearlElationSkill',characterId:'1503',skillId:'150320',title:'Pearl · Next-attack Elation',description:'One explicit eligible teammate attack after Pearl’s Elation Skill.'},
  {id:'sw999ElationSkill',characterId:'1506',skillId:'150620',title:'Silver Wolf LV.999 · Regular Elation Skill',description:'Hidden MMR gain only; no damage.'},
  {id:'pearlSkill',characterId:'1503',skillId:'150302',title:'Pearl · Skill healing',description:'Healing for each ally; lowest-HP ally receives another instance.'},
  {id:'pearlRepellency',characterId:'1503',skillId:'150304',title:'Pearl · Repellency',description:'Explicit incoming damage and Certified Banger resource scenario.'},
  {id:'sw999EnhancedBasic',characterId:'1506',skillId:'150608',title:'Silver Wolf LV.999 · Godmode enhanced Basic',description:'All random bounces assigned to inspected enemy; loot excluded.'},
  {id:'sw999Loot',characterId:'1506',skillId:'150603',title:'Silver Wolf LV.999 · Top Loot Box',description:'One successful proc; split damage, optional Sword reward.'},
  {id:'waveflairFervor',characterId:'1513',skillId:'151304',title:'Waveflair · Fervor threshold trigger',description:'One triggered Elation Skill with fixed Punchline.'},
  {id:'sparxieUltimate',characterId:'1501',skillId:'150103',title:'Sparxie · Ultimate',description:'ATK scaling includes current Elation; optional Talent damage.'},
  {"id":"evanesciaBasic","characterId":"1505","title":"Evanescia · Basic ATK","skillId":"150501","description":"Single ordinary Physical hit."},
  {"id":"evanesciaSkill","characterId":"1505","title":"Evanescia · Skill blast","skillId":"150502","description":"Primary and adjacent Physical hits; optional recorded Talent Elation."},
  {"id":"evanesciaElationSkill","characterId":"1505","title":"Evanescia · Elation Skill","skillId":"150520","description":"Area Elation using team Punchline."},
  {"id":"yaoBasic","characterId":"1502","title":"Yao Guang · Basic ATK blast","skillId":"150201","description":"Primary and adjacent Physical hits."},
  {"id":"yaoElationSkill","characterId":"1502","title":"Yao Guang · Elation Skill","skillId":"150220","description":"Area and random Elation hits; Woe’s Whisper applied before damage."},
  {"id":"ahaBasic","characterId":"1511","title":"Aha · Basic ATK","skillId":"151101","description":"Quantum Elation using personal Certified Banger."},
  {"id":"ahaSkill","characterId":"1511","title":"Aha · Skill follow-up","skillId":"151102","description":"Quantum Elation follow-up; extra trace hit requires separate ally element."},
  {"id":"ahaElationSkill","characterId":"1511","title":"Aha · Elation Skill","skillId":"151120","description":"Area Elation using team Punchline; Instant true-damage tally excluded."},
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
export function resolveAscendedRank(members:readonly {characterId:string;eidolons:unknown}[]):1|2|null{
 const matches=members.filter(m=>m.characterId==='1511');
 if(matches.length!==1)return null;
 const raw=matches[0].eidolons;
 if(raw===null||raw===undefined||raw===''||typeof raw==='boolean')return null;
 const e=Number(raw);
 return Number.isInteger(e)&&e>=0&&e<=6?(e>=2?2:1):null;
}
export type MechanicSettings={
  ascendedPath?:boolean;ascendedUltimateReady?:boolean;partyTrick?:number;bliss?:number;highestPartyTrick?:number;pearlExtraBanger?:number;pearlExtraPunchline?:number;tbTotalDamage?:number;
  allyUnitId?:string;allySkillVariant?:'regular'|'enhanced';allyHasElation?:boolean;allySkillCoefficient?:number;allySkillHits?:number;allySkillLevel?:number;
  incomingDamage?:number;lowHp?:boolean;lootSword?:boolean;godmode?:boolean;archetypeElation?:number;archetypeUnitId?:string;
  farming?:number;allyElement?:MechanicEvent['element'];allyElation?:number;allyCritRate?:number;allyCritDamage?:number;hiddenMMR?:number;foxVulnerability?:boolean;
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
  enemyCount?:number;
  fervor?:number;
  maxEnergy?:number;
  instantDamage?:number;
};
export const DEFAULT_MECHANIC_SETTINGS:MechanicSettings={
  certifiedBanger:false,certifiedBangerPoints:0,punchline:0,merrymakeBonus:0,
  energyAccumulated:0,skillPointSpent:false,dotTickDamage:0,dotCount:1,
  arcanaStacks:1,epiphany:false,adjacentTargets:0,zoneTriggers:0,
  enemyCount:1,fervor:0,maxEnergy:0,instantDamage:0,enableAbility:false
};
export type MechanicEvent=import('./combatAdapter').ActionPacket;
export type TeammateProfile={id:string;name:string;characterId:string;element:MechanicEvent['element'];path:string;level:number;stats:import('./damagePreview').DamageStat[];baseStats:import('./damagePreview').DamageStat[];traceLevels:unknown;majorTraceParams:Readonly<Record<string,readonly number[]>>;damageEffects:import('./damagePreview').DamageEffect[];settings:MechanicSettings;};
export type MechanicSequence={
  title:string;events:MechanicEvent[];notes:string[];
  nextArcanaStacks?:number;
  instantShare?:{coefficient:number;enemyCount:number};
  support?:{kind:'healing'|'repellency';coefficient:number;flat:number;repeat?:number;capacityPerPoint?:number;maxPoints?:number;lowHpReduction?:number};
  state?:{label:string;value:number}[];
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
  result.enemyCount=typeof v.enemyCount==='number'&&valid(v.enemyCount)?clamp(Math.round(v.enemyCount),1,5):1;
  result.fervor=typeof v.fervor==='number'&&valid(v.fervor)?clamp(Math.floor(v.fervor),0,30):0;
  result.maxEnergy=typeof v.maxEnergy==='number'&&valid(v.maxEnergy)?clamp(v.maxEnergy,0,1000):0;
  result.instantDamage=typeof v.instantDamage==='number'&&valid(v.instantDamage)?clamp(v.instantDamage,0,1e12):0;
  result.farming=typeof v.farming==='number'&&valid(v.farming)?clamp(Math.floor(v.farming),0,20):0;
  result.hiddenMMR=typeof v.hiddenMMR==='number'&&valid(v.hiddenMMR)?clamp(v.hiddenMMR,0,v.ascendedPath===true?1059:300):0;
  result.ascendedPath=v.ascendedPath===true;result.ascendedUltimateReady=v.ascendedUltimateReady===true;
  for(const k of ['partyTrick','bliss','highestPartyTrick','pearlExtraBanger','pearlExtraPunchline','tbTotalDamage'] as const)if(typeof v[k]==='number'&&valid(v[k] as number))result[k]=clamp(v[k] as number,0,k==='tbTotalDamage'?1e12:100000);
  result.foxVulnerability=v.foxVulnerability===true;
  if(typeof v.archetypeUnitId==='string'&&v.archetypeUnitId.length<=128)result.archetypeUnitId=v.archetypeUnitId;
  if(typeof v.allyUnitId==='string'&&v.allyUnitId.length<=128)result.allyUnitId=v.allyUnitId;
  result.allySkillVariant=v.allySkillVariant==='enhanced'?'enhanced':'regular';
  result.allyHasElation=v.allyHasElation===true;
  if(typeof v.allySkillCoefficient==='number'&&valid(v.allySkillCoefficient))result.allySkillCoefficient=clamp(v.allySkillCoefficient,0,100000);
  result.allySkillHits=typeof v.allySkillHits==='number'&&valid(v.allySkillHits)?clamp(Math.floor(v.allySkillHits),1,100):1;
  result.godmode=v.godmode===true;result.lowHp=v.lowHp===true;result.lootSword=v.lootSword===true;
  for(const k of ['incomingDamage','archetypeElation'] as const)if(typeof v[k]==='number'&&valid(v[k] as number))result[k]=clamp(v[k] as number,0,k==='incomingDamage'?1e9:10000);
  if(['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'].includes(String(v.allyElement)))result.allyElement=v.allyElement as MechanicEvent['element'];
  for(const k of ['allyElation','allyCritRate','allyCritDamage'] as const)if(typeof v[k]==='number'&&valid(v[k] as number))result[k]=clamp(v[k] as number,0,k==='allyCritRate'?100:10000);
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
  majorTraceParams?:Readonly<Record<string,readonly number[]>>;
  teammateProfiles?:Readonly<Record<string,TeammateProfile>>;
  elationTeamCount?:number;
  waveflairAscendedTrace?:boolean;
  activeEnemyEffects?:readonly import('./damagePreview').DamageEffect[];
  ascendedRank?:1|2|null;
}):MechanicSequence|null{
  const template=MECHANIC_TEMPLATES.find(x=>x.id===input.mechanicId&&x.characterId===input.characterId);
  if(!template)return null;
  const skill=lookupSkillLevel(input.traceLevels,template.skillId,input.skills);
  if(!skill)return {title:template.title,events:[],notes:['Record the actual '+template.title+' skill level in Character Progression. Unrecorded levels are not assumed.']};
  const p=skill.params,settings=sanitizeMechanicSettings(input.settings);
  const out:MechanicSequence={title:template.title,events:[],notes:['Using '+template.skillId+' at recorded Lv '+skill.level+'. '+template.description]};
  const ascendedId=template.characterId+'29';
  const rank=input.ascendedRank;
  const params=(rank===1||rank===2)?input.skills[ascendedId]?.params?.[rank-1]:undefined;
  const ascended=settings.ascendedPath&&params&&(rank===1||rank===2)?{level:rank,params}:null;
  if(settings.ascendedPath&&!ascended)out.notes.push('Ascended Path requires a linked Aha with valid Eidolon data and catalogue coefficients; base action only.');
  const ap=ascended?.params;
  const finish=()=>{
    if(!ap)return out;
    const id=template.characterId;
    const nonTrue=out.events.filter(e=>e.kind!=='detonation');
    const scale=(mult:number)=>{if(valid(mult)&&mult>=0)for(const e of nonTrue)e.coefficient=Math.round(e.coefficient*(1+mult)*10000)/10000;};
    const ignore=(fraction:number)=>{if(valid(fraction)&&fraction>=0)for(const e of nonTrue)e.defIgnoreBonus=(e.defIgnoreBonus??0)+fraction*100;};
    if(id==='1513'&&input.waveflairAscendedTrace&&['waveflairElationSkill','waveflairEnhancedElation','waveflairFervor'].includes(template.id))for(const e of nonTrue){e.isFollowUp=true;e.trigger='follow_up';}
    if(id==='1503'&&template.id==='pearlElationSkill'){out.state=[...(out.state??[]),{label:'Party Trick cap',value:ap[0]}];if(settings.pearlExtraBanger!==undefined&&settings.pearlExtraPunchline!==undefined&&[ap[1],ap[2]].every(valid))out.state.push({label:'Retained extra-turn Certified Banger',value:settings.pearlExtraBanger*ap[1]},{label:'Retained extra-turn Punchline',value:settings.pearlExtraPunchline*ap[2]});out.notes.push('Retention preview uses explicitly supplied extra-turn starting gains, not current holdings; no rounding or automatic ledger mutation inferred.');}
    if(id==='1501'&&template.id==='sparxieElationSkill')scale(ap[4]);
    if(id==='1502'&&template.id==='yaoGreatBoon')scale(ap[0]);
    if(id==='1505'){ignore(ap[1]);if(template.id==='evanesciaUltimate'&&settings.ascendedUltimateReady)scale(ap[0]);}
    if(id==='1511')ignore(ap[1]);
    if(id==='1506'&&valid(ap[2]))for(const e of nonTrue)e.critDamageBonus=(e.critDamageBonus??0)+ap[2]*100;
    if(id==='1511'&&valid(ap[2]))for(const e of nonTrue)e.critRateBonus=(e.critRateBonus??0)+ap[2]*100;
    out.notes.push('Faces of Elation Lv '+ascended!.level+' — explicitly active; supported action modifiers only. Party Trick/Bliss scheduling and team-wide effects are separate.');
    return out;
  };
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
  const indexed=INDEXED_ACTIONS.find(x=>x.id===template.id);
  if(indexed){
    const scaling=indexed.kind==='elation'?'none':indexed.scaling??'ATK';
    const count=indexed.primaryCount===undefined?1:p[indexed.primaryCount];
    const farm=template.id==='sparxieEnhanced'?lookupSkillLevel(input.traceLevels,'150109',input.skills):null;
    const farming=template.id==='sparxieEnhanced'?(settings.farming??0):0;
    const farmBonus=(i:number)=>farming===0?0:farm&&valid(farm.params[i])?farming*farm.params[i]:NaN;
    add('Primary / area damage',indexed.kind,p[indexed.index]+farmBonus(3),indexed.element,scaling,count,{usingBanger:false});
    if(indexed.adjacent!==undefined&&settings.adjacentTargets>0)add('Adjacent damage',indexed.kind,p[indexed.adjacent]+farmBonus(4),indexed.element,scaling,Math.min(2,settings.adjacentTargets),{target:'adjacent'});
    if(indexed.bounceIndex!==undefined&&indexed.bounceCount!==undefined)add('Random hits (all on inspected target)','elation',p[indexed.bounceIndex],indexed.element,'none',p[indexed.bounceCount],{usingBanger:false});
    if(indexed.splitIndex!==undefined)add('Final damage share','elation',p[indexed.splitIndex]/(settings.enemyCount??1),indexed.element,'none',1,{usingBanger:false});
    if(indexed.fervorIndex!==undefined&&(settings.fervor??0)>0)add('Fervor bonus bounces','elation',p[indexed.fervorIndex],indexed.element,'none',settings.fervor??0,{usingBanger:false});
    if(settings.certifiedBanger&&indexed.talentSkill&&indexed.talentIndex!==undefined){
      const t=lookupSkillLevel(input.traceLevels,indexed.talentSkill,input.skills);
      if(t)add('Talent · additional Elation','elation',t.params[indexed.talentIndex],indexed.element,'none',1,{usingBanger:true,source:{characterId:template.characterId,formId:template.characterId,abilityId:indexed.talentSkill,actionId:template.id,level:t.level}});
      else out.notes.push('Recorded Talent level required for additional Elation.');
      if(['8009','8010'].includes(template.characterId))out.notes.push('Enter the highest Certified Banger points among allies, not only Trailblazer’s points.');
    }
    if(settings.certifiedBanger&&indexed.ownTalent!==undefined)add('Enhanced Basic · additional Elation','elation',p[indexed.ownTalent],indexed.element,'none',1,{usingBanger:true});
    if(template.characterId==='1503'&&['pearlWave','pearlNight'].includes(template.id)){
      if([p[1],p[3]].every(valid))out.support={kind:'healing',coefficient:p[1]*100,flat:p[3],repeat:2};
      const ult=lookupSkillLevel(input.traceLevels,'150303',input.skills);
      if(settings.archetypeUnitId){
        const ally=input.teammateProfiles?.[settings.archetypeUnitId];
        if(!ally||ally.id!==settings.archetypeUnitId||ally.characterId==='1503'||!ally.path||!ult||
          (ally.path.toLowerCase()==='elation')!==(template.id==='pearlNight')){
          out.events=[];delete out.support;
          out.notes.push('Deep Learning requires a recorded Ultimate and another linked ally. Select Starry Night for Elation or Great Wave for other Paths.');
          return finish();
        }
        add('Archetype · '+ally.name+' inherited Ice Elation','elation',ult.params[1],'Ice','none',1,{
          usingBanger:true,attackerUnitId:ally.id,pointsOverride:settings.certifiedBangerPoints,
          source:{characterId:'1503',formId:'1503',abilityId:'150303',actionId:template.id,level:ult.level}});
        out.notes.push('Uses the linked Archetype’s combat profile with Pearl’s entered Banger points. Deep Learning charges are manual.');
      }else if(settings.archetypeElation!==undefined&&settings.allyCritRate!==undefined&&settings.allyCritDamage!==undefined&&ult)
        add('Archetype · inherited Ice Elation','elation',ult.params[1],'Ice','none',1,{usingBanger:true,elationOverride:settings.archetypeElation,critRateOverride:settings.allyCritRate,critDamageOverride:settings.allyCritDamage});
      else out.notes.push('Supply Archetype Elation and CRIT stats and record Ultimate level to preview inherited damage. Only select this variant for active Deep Learning; charge consumption and other inherited modifiers are excluded.');
    }
    if(template.id==='sparxieEnhanced'){
      if(farming&&!farm)out.notes.push('Record Engagement Farming skill level; boosted direct damage unavailable.');
      const t=lookupSkillLevel(input.traceLevels,'150104',input.skills);
      if(settings.certifiedBanger&&t){
        const source={characterId:'1501',formId:'1501',abilityId:'150104',actionId:template.id,level:t.level};
        add('Talent · primary Elation','elation',t.params[2],'Fire','none',1,{usingBanger:true,source});
        if(settings.adjacentTargets>0)add('Talent · adjacent Elation','elation',t.params[3],'Fire','none',Math.min(2,settings.adjacentTargets),{usingBanger:true,target:'adjacent',source});
        if(farming>0)add('Talent · farming bounces','elation',t.params[0],'Fire','none',farming,{usingBanger:true,source});
      }else if(settings.certifiedBanger)out.notes.push('Record Talent level for Elation damage.');
    }
    return finish();
  }
  const talent=lookupSkillLevel(input.traceLevels,'150504',input.skills);
  const evTrace=input.majorTraceParams?.['1505101'];
  const extraBounces=evTrace?.[(settings.enemyCount??1)>=3?1:(settings.enemyCount??1)===2?2:3]??0;
  const addEvanTalent=(label:string,index:number,count=1,other:Partial<MechanicEvent>={})=>{
    if(!talent){out.notes.push('Talent level missing: additional Elation unavailable.');return;}
    add(label,'elation',talent.params[index],'Physical','none',count,{usingBanger:true,...other,
      source:{characterId:'1505',formId:'1505',abilityId:'150504',actionId:template.id,level:talent.level}});
  };
  switch(template.id){
    case 'tb8009Ultimate':
    case 'tb8010Ultimate':{
      if(![p[0],p[1],p[2],p[3],p[4],p[5]].every(valid)){out.notes.push('Ultimate parameters unavailable.');break;}
      const teamCrit=p[0]+(ap&&valid(ap[0])?ap[0]:0);
      out.state=[{label:ap?'Team CRIT DMG bonus (%)':'Target CRIT DMG bonus (%)',value:teamCrit*100},{label:'Buff duration (turns)',value:p[1]},{label:'Punchline gained',value:p[5]}];
      const ally=settings.allyUnitId?input.teammateProfiles?.[settings.allyUnitId]:undefined;
      const refund=input.majorTraceParams?.[template.characterId+'102']?.[1];
      if(refund!==undefined&&Number.isInteger(refund)&&refund>0)out.state.push({label:'Skill Points restored before cap',value:refund});
      if(settings.allyUnitId&&(!ally||ally.id!==settings.allyUnitId||!ally.path)){out.notes.push('Selected teammate profile is unavailable; no triggered action calculated.');break;}
      if(ally?ally.path.toLowerCase()!=='elation':!settings.allyHasElation){out.state.push({label:'Target action advance (%)',value:p[2]*100});break;}
      out.state.push({label:'Target Certified Banger gained',value:p[3]},{label:'Triggered skill fixed Punchline',value:p[4]});
      if(ally){
        if(ap&&ally.characterId==='1511'){
          const ownId=template.characterId==='8009'?'tb8009ElationSkill':'tb8010ElationSkill';
          if(settings.highestPartyTrick===undefined||![ap[1],ap[2]].every(valid)){out.notes.push('Enter highest ally Party Trick to preview the special Trailblazer → Aha sequence.');break;}
          const own=buildMechanicSequence({mechanicId:ownId,characterId:template.characterId,traceLevels:input.traceLevels,skills:input.skills,settings:{...settings,enableAbility:true,punchline:settings.highestPartyTrick},ascendedRank:input.ascendedRank});
          const aha=buildMechanicSequence({mechanicId:'ahaElationSkill',characterId:'1511',traceLevels:ally.traceLevels,skills:input.skills,settings:{...ally.settings,ascendedPath:true,enableAbility:true,punchline:p[4],instantDamage:0,enemyCount:settings.enemyCount},ascendedRank:input.ascendedRank});
          const cd=ally.stats.find(x=>x.stat==='CRIT DMG')?.value;
          if(!own?.events.length||!aha?.events.length||cd===undefined||!valid(cd)){out.notes.push('Recorded Trailblazer/Aha Elation Skill and ally CRIT DMG required.');break;}
          for(const e of own.events.filter(e=>e.kind==='elation'))out.events.push({...e,label:'Trailblazer · '+e.label,coefficient:e.coefficient*(1+ap[1]),pointsOverride:settings.highestPartyTrick,critDamageBonus:teamCrit*100,order:out.events.length});
          for(const e of aha.events.filter(e=>e.kind==='elation'))out.events.push({...e,label:ally.name+' · '+e.label,attackerUnitId:ally.id,pointsOverride:p[4],critDamageOverride:cd+teamCrit*100,order:out.events.length});
          if(settings.tbTotalDamage!==undefined)add('Aha · special True DMG share','detonation',ap[2]/(settings.enemyCount??1),'Quantum','none',1,{preMitigatedInput:settings.tbTotalDamage});
          else out.notes.push('Enter actual total preceding Trailblazer skill damage across enemies for the special True DMG share; not inferred from inspected-target random hits.');
          out.notes.push('Special sequence uses explicit highest Party Trick and fixed Aha Punchline; Trailblazer baseline CRIT DMG must exclude this Ultimate buff. Instant scheduling and all-enemy damage still separate.');
          break;
        }
        const ids:Record<string,MechanicId>={'1501':'sparxieElationSkill','1502':'yaoElationSkill','1505':'evanesciaElationSkill','1513':'waveflairElationSkill','8009':'tb8009ElationSkill','8010':'tb8010ElationSkill','1511':'ahaElationSkill'};
        const id=ally.characterId==='1506'?(settings.allySkillVariant==='enhanced'?'sw999EnhancedElation':'sw999ElationSkill'):ally.characterId==='1513'&&settings.allySkillVariant==='enhanced'?'waveflairEnhancedElation':ids[ally.characterId];
        if(ally.characterId==='1503'){out.notes.push('Pearl grants a next-attack effect, not immediate damage. Evaluate Pearl’s Next-attack Elation separately.');break;}
        if(!id){out.notes.push('Automatic triggered Elation Skill unavailable for '+ally.name+'; no manual coefficient substituted.');break;}
        const nested=buildMechanicSequence({mechanicId:id,characterId:ally.characterId,traceLevels:ally.traceLevels,skills:input.skills,settings:{...ally.settings,ascendedPath:settings.ascendedPath,enableAbility:true,punchline:p[4],enemyCount:settings.enemyCount,instantDamage:0},ascendedRank:input.ascendedRank,majorTraceParams:ally.majorTraceParams});
        const cd=ally.stats.find(x=>x.stat==='CRIT DMG')?.value;
        if(!nested||cd===undefined||!Number.isFinite(cd)){out.notes.push('Missing ally action or CRIT DMG; damage unavailable.');break;}
        const woe=ally.characterId==='1502'?lookupSkillLevel(ally.traceLevels,'150220',input.skills)?.params[2]:undefined;
        const woeActive=input.activeEnemyEffects?.some(e=>e.kind==='vulnerability'&&e.source.includes('Let Thy Fortune Burst in Flames'))??false;
        for(const event of nested.events.filter(e=>e.kind==='elation'))out.events.push({...event,label:ally.name+' · '+event.label,order:out.events.length,attackerUnitId:ally.id,pointsOverride:p[4],critDamageOverride:cd+teamCrit*100,...(woe!==undefined&&!woeActive?{vulnerabilityBonus:woe*100}:{})});
        if(nested.state)out.state.push(...nested.state);
        out.notes.push(...nested.notes,'Triggered skill uses '+ally.name+'’s own recorded action and pre-Ultimate stats. Aha Instant tally and other subsequent triggers excluded.');
      }else if(settings.allyElement&&settings.allyElation!==undefined&&settings.allyCritRate!==undefined&&settings.allyCritDamage!==undefined&&settings.allySkillCoefficient!==undefined){
        add('Selected ally · triggered Elation Skill (manual coefficient)','elation',settings.allySkillCoefficient/100,settings.allyElement,'none',settings.allySkillHits??1,{pointsOverride:p[4],elationOverride:settings.allyElation,critRateOverride:settings.allyCritRate,critDamageOverride:settings.allyCritDamage+teamCrit*100,manualAllyProfile:true});
      }else out.notes.push('Supply ally element, Elation, CRIT stats and per-hit Elation Skill coefficient to calculate triggered damage. Ally profile and coefficient are manual; use pre-buff CRIT DMG.');
      out.notes.push(ap?'Team CRIT DMG buff and targeted Crowd Control dispel; special Aha sequence and scheduling not yet modeled.':'Targeted buff and Crowd Control dispel; action scheduling not modeled.');
      break;
    }
    case 'sw999ElationSkill':
      if(valid(p[0])&&p[0]>=0)out.state=[{label:'Hidden MMR gained',value:p[0]}];
      else out.notes.push('Hidden MMR coefficient unavailable.');
      break;
    case 'pearlElationSkill':{
      const ally=settings.allyUnitId?input.teammateProfiles?.[settings.allyUnitId]:undefined;
      const count=input.elationTeamCount;
      if(!ally||ally.id!==settings.allyUnitId){out.notes.push('Select an available owned teammate profile. No damage substituted.');break;}
      if(typeof count!=='number'||!Number.isInteger(count)||count<1){out.notes.push('Complete linked team composition is required to resolve Pearl’s coefficient.');break;}
      const coefficient=p[Math.min(4,count)-1];
      if(!valid(coefficient)||coefficient<0){out.notes.push('Pearl next-attack coefficient unavailable.');break;}
      add('Pearl · '+ally.name+' next attack','elation',coefficient,ally.element,'none',1,{attackerUnitId:ally.id,usingBanger:false});
      out.notes.push('One explicitly triggered next-attack instance, using the ally profile and entered team Punchline. Consumption and exact resource sampling remain scenario assumptions; no recursive attack.');
      break;
    }
    case 'pearlSkill':
      if([p[1],p[2]].every(valid))out.support={kind:'healing',coefficient:p[1]*100,flat:p[2],repeat:2};
      else out.notes.push('Healing coefficients unavailable.');
      break;
    case 'pearlRepellency':
      if([p[0],p[1],p[2],p[3],p[4]].every(valid)&&p[4]>0)out.support={kind:'repellency',coefficient:p[1]*100,flat:0,capacityPerPoint:p[4],maxPoints:p[2],lowHpReduction:settings.lowHp?p[3]*100:0};
      break;
    case 'sw999EnhancedBasic':{
      if(!settings.godmode){out.notes.push('Godmode must be active.');break;}
      const t=lookupSkillLevel(input.traceLevels,'150604',input.skills);
      if(!t||![p[0],p[2],p[3],p[5],p[6],p[7],t.params[0],t.params[1],t.params[3],t.params[5]].every(valid)||p[2]<=0||p[5]<=0){out.notes.push('Recorded Talent and enhanced Basic parameters required.');break;}
      const mmr=Math.min(settings.hiddenMMR??0,t.params[0]+(ap&&valid(ap[0])?ap[0]:t.params[1]));
      const boost=1+Math.min(p[6],Math.floor(mmr/p[5]))*p[7];
      const kind=settings.certifiedBanger?'elation':'direct', scaling=settings.certifiedBanger?'none':'ATK';
      const mods={usingBanger:settings.certifiedBanger,critOverflowPoints:mmr,critPerPoint:t.params[3]*100,critDamagePerOverflow:t.params[5]*100};
      add('Godmode · random bounces',kind,p[0]/p[2]*boost,'Imaginary',scaling,p[2],mods);
      add('Godmode · final split hit',kind,p[3]/(settings.enemyCount??1)*boost,'Imaginary',scaling,1,mods);
      out.notes.push('Loot Boxes and wave transitions excluded; bounces assume inspected target.');
      break;
    }
    case 'sw999Loot':
      if(!settings.godmode||!settings.certifiedBanger){out.notes.push('Godmode and Certified Banger must be active.');break;}
      add('Top Loot Box · split Elation','elation',p[2]/(settings.enemyCount??1),'Imaginary','none',1,{usingBanger:true});
      if(settings.lootSword&&valid(p[4]))out.notes.push('Sword reward: '+p[4]*100+'% of total Loot Box damage to highest-HP enemy; separate reward not included.');
      out.notes.push('One successful proc, not a probability-weighted result. Repeated proc chance and other rewards not simulated.');
      break;
    case 'waveflairFervor':{
      if(![p[0],p[3],p[4]].every(valid)||p[0]<=0||p[3]<p[0]){out.notes.push('Fervor parameters unavailable.');break;}
      const fervor=Math.min(settings.fervor??0,p[3]);
      if(fervor<p[0]){out.notes.push('Fervor threshold not reached.');break;}
      const t=lookupSkillLevel(input.traceLevels,'151320',input.skills);
      if(!t){out.notes.push('Record regular Elation Skill rank.');break;}
      const source={characterId:'1513',formId:'1513',abilityId:'151320',actionId:template.id,level:t.level};
      add('Triggered Elation · area','elation',t.params[0],'Quantum','none',1,{pointsOverride:p[4],source});
      add('Triggered Elation · random bounces','elation',t.params[2],'Quantum','none',t.params[1],{pointsOverride:p[4],source});
      out.notes.push('One eligible trigger with fixed Punchline; subsequent Fervor consumption and enhanced state scheduling not inferred.');
      break;
    }
    case 'sparxieUltimate':{
      add('Ultimate · Elation-scaled ATK hit','direct',p[1],'Fire','ATK',1,{elationAtkCoefficient:p[2]*100});
      const t=lookupSkillLevel(input.traceLevels,'150104',input.skills);
      if(settings.certifiedBanger&&t)add('Talent · Ultimate Elation','elation',t.params[1],'Fire','none',1,{usingBanger:true,source:{characterId:'1501',formId:'1501',abilityId:'150104',actionId:template.id,level:t.level}});
      break;
    }
    case 'evanesciaBasic':add('Basic · Physical hit','direct',p[0],'Physical','ATK');break;
    case 'evanesciaSkill':
      add('Skill · primary','direct',p[1],'Physical','ATK');
      if(settings.adjacentTargets>0)add('Skill · adjacent','direct',p[2],'Physical','ATK',Math.min(2,settings.adjacentTargets),{target:'adjacent'});
      if(settings.certifiedBanger){
        addEvanTalent('Talent · primary Elation',6);
        if(settings.adjacentTargets>0)addEvanTalent('Talent · adjacent Elation',6,Math.min(2,settings.adjacentTargets),{target:'adjacent'});
      }
      break;
    case 'evanesciaElationSkill':add('Elation Skill · area','elation',p[1],'Physical','none',1,{usingBanger:false});break;
    case 'yaoBasic':
      add('Basic · primary','direct',p[0],'Physical','ATK');
      if(settings.adjacentTargets>0)add('Basic · adjacent','direct',p[1],'Physical','ATK',Math.min(2,settings.adjacentTargets),{target:'adjacent'});
      break;
    case 'yaoElationSkill':
      add('Elation Skill · area','elation',p[1],'Physical','none',1,{usingBanger:false});
      add('Elation Skill · random hits (inspected)','elation',p[5],'Physical','none',p[4],{usingBanger:false});
      out.notes.push('Woe’s Whisper vulnerability is applied in the action preview from the recorded skill; random hits assume inspected target.');
      break;
    case 'ahaBasic':add('Basic · Quantum Elation','elation',p[0],'Quantum','none',1,{usingBanger:true});break;
    case 'ahaSkill':{
      const target=settings.allyUnitId?input.teammateProfiles?.[settings.allyUnitId]:undefined;
      if(settings.allyUnitId&&(!target||target.id!==settings.allyUnitId||target.characterId==='1511')){
        out.notes.push('Select another linked teammate as Emanator.');break;
      }
      const element=target?target.element:settings.allyElement;
      add('Skill · Quantum Elation follow-up','elation',p[1],'Quantum','none',1,{usingBanger:true,isFollowUp:true});
      if(input.majorTraceParams?.['1511101']&&element)add('Major trace · Emanator element Elation','elation',input.majorTraceParams['1511101'][0],element,'none',1,{usingBanger:true});
      else out.notes.push('Select Emanator element with the major trace unlocked for the extra hit.');
      break;
    }
    case 'ahaElationSkill':
      add('Elation Skill · area','elation',p[0],'Quantum','none',1,{usingBanger:false});
      if((settings.instantDamage??0)>0)add('Instant · ally damage tally share','detonation',p[1]/(settings.enemyCount??1),'Quantum','none',1,{preMitigatedInput:settings.instantDamage});
      else {out.instantShare={coefficient:p[1]*100,enemyCount:settings.enemyCount??1};out.notes.push('Explicit replay can accumulate eligible preceding ally hits; otherwise enter total ally non-True damage.');}
      break;
    case 'evanesciaUltimate':
      add('Ultimate · area hit on inspected target','direct',p[0],'Physical','ATK');
      add('Ultimate · random-target hits (all assigned to inspected target)','direct',p[2],'Physical','ATK',Number.isInteger(p[1])?p[1]+extraBounces:NaN);
      out.notes.push('Actual target allocation is random: all random hits land here in this scenario, not a guaranteed outcome.');
      if(settings.certifiedBanger){
        if((settings.maxEnergy??0)>0){
          const points=Math.max(settings.certifiedBangerPoints,settings.maxEnergy??0);
          addEvanTalent('Talent · Ultimate area Elation',5,1,{pointsOverride:points});
          addEvanTalent('Talent · Ultimate random Elation',7,Number.isInteger(p[1])?p[1]+extraBounces:NaN,{pointsOverride:points});
        }else out.notes.push('Enter actual Max Energy to enable Ultimate Talent Elation; no floor assumed.');
      }
      break;
    case 'evanesciaFox':
      if(!valid(p[2])||p[2]<=0)out.notes.push('Master Fox trigger threshold unavailable.');
      else if(settings.energyAccumulated<Number(p[2]))out.notes.push('Master Fox does not trigger until '+p[2]+' accumulated Energy.');
      else {
        const trace=input.majorTraceParams?.['1505102'];
        const vulnerability=trace&&valid(trace[0])&&valid(trace[1])?trace[0]*100:undefined;
        const before=settings.foxVulnerability&&vulnerability!==undefined?{vulnerabilityBonus:vulnerability}:{};
        add('Master Fox · follow-up area hit','direct',p[0],'Physical','ATK',1,{isFollowUp:true,...before});
        if(settings.certifiedBanger)add('Master Fox · Talent Elation','elation',p[1],'Physical','none',1,{usingBanger:true,isFollowUp:true,...before});
        if(vulnerability!==undefined){out.state=[{label:'Vulnerability applied (%)',value:vulnerability},{label:'Enemy turns',value:trace![1]}];out.notes.push('Vulnerability applied by this action; same-hit timing not independently validated. Checkbox represents vulnerability already active before this attack.');}
      }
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
    case 'yaoGreatBoon':{
      const ally=settings.allyUnitId?input.teammateProfiles?.[settings.allyUnitId]:undefined;
      if(settings.allyUnitId&&!ally){out.notes.push('Selected teammate profile is unavailable; Great Boon damage excluded.');break;}
      if(!settings.certifiedBanger)out.notes.push('Great Boon requires Yao Guang to hold Certified Banger.');
      else if(ally)add('Great Boon · '+ally.name+' attack','elation',p[0],ally.element,'none',settings.skillPointSpent?2:1,{usingBanger:true,attackerUnitId:ally.id,useCasterElationFloor:true});
      else add('Great Boon · extra Elation after ally attack','elation',p[0],settings.allyElement??'Physical','none',settings.skillPointSpent?2:1,{usingBanger:true,minimumElation:settings.allyElation,critRateOverride:settings.allyCritRate,critDamageOverride:settings.allyCritDamage});
      out.notes.push('One boon per normal ally attack; SP-consuming attack adds one. Automatic mode uses the selected ally profile and Yao Guang’s Elation floor; manual mode retains explicit legacy overrides. It does not recursively trigger itself.');
      break;}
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
  return finish();
}
