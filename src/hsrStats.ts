import { relicContributions, type RelicLike, normalizeStat, PERCENT_STATS, resolveEquippedSets } from './relicRules';
import {propertyEffects,traceEffects,coneEffects,majorTraceParameters,majorTraceStatEffects,type TraceTreeNode,type ConeRank,type Effect} from './hsrEffects';

// Live, version-specific game data. The API is a public static game-data
// index: no PATHBOUND user account records are transmitted to it.
export const GAME_DATA_VERSION='03907e798b46f9eb109a1f882055cdf49ce3d374';
// Date of this immutable indexed snapshot. Freshness is checked separately by
// the repository's scheduled audit and must not be inferred from a raw-data repo.
export const GAME_DATA_INDEXED_DATE='2026-11-11';
export const GAME_DATA_ROOT='https://raw.githubusercontent.com/Mar-7th/StarRailRes/'+GAME_DATA_VERSION+'/index_new/en/';
export const GAME_ART_ROOT='https://raw.githubusercontent.com/Mar-7th/StarRailRes/'+GAME_DATA_VERSION+'/';
export type GameCharacter = {id:string;name:string;portrait?:string;icon?:string;rarity?:number;path?:string;element?:string;skill_trees?:string[];skills?:string[];ranks?:string[]};
export type GameCone = {id:string;name:string;portrait?:string;icon?:string;rarity?:number;path?:string};
export type Growth = {base:number;step:number};
export type PromotionRow = {hp?:Growth;atk?:Growth;def?:Growth;spd?:Growth;crit_rate?:Growth;crit_dmg?:Growth};
export type Promotion = {values:PromotionRow[]};
export type GameSet = {id:string;name:string;properties?:{type:string;value:number}[][]};
export type GameData = {
  characters:Record<string,GameCharacter>;
  character_promotions:Record<string,Promotion>;
  light_cones:Record<string,GameCone>;
  light_cone_promotions:Record<string,Promotion>;
  relic_sets:Record<string,GameSet>;
  character_skill_trees:Record<string,TraceTreeNode>;
  light_cone_ranks:Record<string,ConeRank>;
  character_skills:Record<string,{id:string;name:string;desc?:string;simple_desc?:string;type_text?:string;max_level?:number;params?:number[][]}>;
  character_ranks:Record<string,{id:string;name:string;rank:number;desc:string}>;
};
export type StatValue={stat:string;value:number};
export type Calculation={stats:StatValue[]; base:StatValue[]; character:GameCharacter;lightCone:GameCone|null;notes:string[];effects:Effect[];rawStats:StatValue[]};
const N=(v:unknown)=>String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const matchGameCharacter=(list:Record<string,GameCharacter>,name:string)=>Object.values(list).find(c=>N(c.name)===N(name) || (N(name)==='aha'&&N(c.name)==='aeonaha'));
export const matchGameCone=(list:Record<string,GameCone>,name:string)=>Object.values(list).find(c=>N(c.name)===N(name) || (N(name)==='mushyshroomy'&&N(c.name)==='mushyshroomysadventures'));
export function legalAscension(level:number,stage:number):boolean {
  const min=[1,20,30,40,50,60,70],max=[20,30,40,50,60,70,80];
  return Number.isInteger(level)&&Number.isInteger(stage)&&stage>=0&&stage<=6&&level>=min[stage]&&level<=max[stage];
}
export function effectiveAscension(level:number,explicit:unknown):number|null {
  if(explicit!==null&&explicit!==undefined&&explicit!=='')return legalAscension(level,Number(explicit))?Number(explicit):null;
  // Only 80 is unambiguously at ascension 6; level 1 is at ascension 0.
  if(level===80)return 6;
  if(level===1)return 0;
  return null;
}
function growth(row:PromotionRow,key:keyof PromotionRow,level:number):number{
  const v=row[key];
  return v ? v.base+v.step*(level-1):0;
}
const round=(v:number)=>Math.round((v+Number.EPSILON)*10000)/10000;
function toStats(row:PromotionRow,level:number):Record<string,number>{
  return {HP:growth(row,'hp',level),ATK:growth(row,'atk',level),DEF:growth(row,'def',level),SPD:growth(row,'spd',level),
    'CRIT Rate':growth(row,'crit_rate',level)*100,'CRIT DMG':growth(row,'crit_dmg',level)*100};
}
function numeric(v:unknown):number|null{
  const n=typeof v==='number'?v:Number(v);
  return v===null||v===undefined||v===''||!Number.isFinite(n)?null:n;
}
export function calculateSheet(args:{
  catalogue:GameData;characterName:string;characterId?:string|null;level:number;characterAscension:number|null;
  coneName?:string|null;coneId?:string|null;coneLevel?:number|null;coneAscension?:number|null;coneSuperimposition?:number|null;eidolons?:number|null;traceLevels?:unknown;relics:(RelicLike & {set_name?:string;game_relic_set_id?:string|null})[];
}):Calculation|null{
  const {catalogue,characterName,characterId,level,characterAscension,coneName,coneId,coneLevel,coneAscension,relics,traceLevels,coneSuperimposition,eidolons}=args;
  const character=characterId?catalogue.characters[characterId]:matchGameCharacter(catalogue.characters,characterName);
  if(!character||!Number.isInteger(level)||level<1||level>80||characterAscension===null)return null;
  const charPromo=catalogue.character_promotions[character.id]?.values[characterAscension];
  if(!charPromo)return null;
  const charBase=toStats(charPromo,level);
  let cone:GameCone|null=null;let lcBase:Record<string,number>={HP:0,ATK:0,DEF:0};
  const notes:string[]=[];
  if(coneName){
    cone=(coneId?catalogue.light_cones[coneId]:matchGameCone(catalogue.light_cones,coneName))||null;
    if(!cone || !coneLevel || coneAscension==null)return null;
    const promotion=catalogue.light_cone_promotions[cone.id]?.values[coneAscension];
    if(!promotion)return null;
    lcBase=toStats(promotion,coneLevel);
  }
  const bonus=Object.fromEntries(relicContributions(relics).map(s=>[normalizeStat(s.stat),s.value]));
  const pieceCounts=new Map<string,number>();
  const resolvedSets=resolveEquippedSets(relics,catalogue.relic_sets);
  notes.push(...resolvedSets.warnings);
  resolvedSets.ids.forEach(id=>pieceCounts.set(id,(pieceCounts.get(id)||0)+1));
  const effects:Effect[]=[];
  const apply=(items:Effect[])=>{
    for(const e of items){bonus[e.stat]=(bonus[e.stat]||0)+e.value;effects.push(e);}
  };
  for(const set of Object.values(catalogue.relic_sets)){
    const count=pieceCounts.get(set.id)||0;
    if(count<2)continue;
    apply(propertyEffects(set.properties?.[0],set.name+' (2-piece)'));
    // Only stat properties explicitly identified in the data as static
    // four-piece effects are applied. Triggered set mechanics are excluded.
    if(count>=4)apply(propertyEffects(set.properties?.[1],set.name+' (4-piece)'));
  }
  apply(traceEffects(character.skill_trees,catalogue.character_skill_trees,traceLevels,characterAscension));
  const majorParams=majorTraceParameters(character.skill_trees,catalogue.character_skill_trees,traceLevels,characterAscension);
  // Verified permanent character-specific Eidolon, included in SHEET stats.
  // All other Eidolons remain explicitly unsupported pending per-character rules.
  if(character.id==='1505'&&Number(eidolons)>=2)apply([{stat:'CRIT DMG',value:36,origin:'Evanescia E2'}]);
  if(cone){
    // Off-path Light Cones still contribute base HP/ATK/DEF, but their
    // superimposition passives do not activate in HSR.
    if(cone.path===character.path){
      apply(coneEffects(catalogue.light_cone_ranks[cone.id],Number(coneSuperimposition)));
    }else{
      notes.push('Equipped Light Cone Path does not match character Path: base stats apply, passive effects are disabled.');
    }
  }
  // Relic bonuses are entered in DISPLAY units: 8.6 means 8.6%.
  const combined=(key:string)=>(charBase[key]||0)+(lcBase[key]||0);
  const formula=(key:string)=>combined(key)*(1+(bonus[key+'%']||0)/100)+(bonus[key]||0);
  const rawStats:StatValue[]=[
    {stat:'HP',value:formula('HP')},
    {stat:'ATK',value:formula('ATK')},
    {stat:'DEF',value:formula('DEF')},
    {stat:'SPD',value:combined('SPD')*(1+(bonus['SPD%']||0)/100)+(bonus.SPD||0)},
    {stat:'CRIT Rate',value:(charBase['CRIT Rate']||0)+(bonus['CRIT Rate']||0)},
    {stat:'CRIT DMG',value:(charBase['CRIT DMG']||0)+(bonus['CRIT DMG']||0)}
  ];
  // Permanent major trace CRIT properties apply to the sheet. SPD-dependent
  // Elation is evaluated in combat (after final speed buffs) below, not here.
  for(const e of majorTraceStatEffects(character.id,majorParams,rawStats).filter(e=>e.stat!=='Elation')){
    const stat=rawStats.find(x=>x.stat===e.stat);
    if(stat){stat.value+=e.value;effects.push(e);}
  }
  const result:StatValue[]=rawStats.map(v=>({stat:v.stat,value:['HP','ATK','DEF'].includes(v.stat)?Math.floor(v.value+1e-7):round(v.value)}));
  const extras=['Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation'];
  extras.forEach(stat=>{rawStats.push({stat,value:bonus[stat]||0});result.push({stat,value:round(bonus[stat]||0)});});
  notes.push('Character and Light Cone base growth, equipped relics, unlocked permanent stat traces, and data-defined unconditional Light Cone/set properties.');
  if(effects.length)notes.push('Applied effects: '+effects.map(e=>e.origin+' '+e.stat+' +'+e.value).join('; '));
  notes.push('Not included: conditional effects, active skills, unmodeled Eidolons, in-combat buffs or unrecognized property types.');
  notes.push('Displayed relic substats can differ from hidden in-game precision.');
  return {stats:result,base:Object.entries(charBase).map(([stat,value])=>({stat,value:round(value+(lcBase[stat]||0))})),
    character,lightCone:cone,notes,effects,rawStats};
}
export function sheetStatText(stat:string,value:number):string {
  if(PERCENT_STATS.has(stat))return value.toFixed(1)+'%';
  if(stat==='SPD')return value.toFixed(1);
  return value.toLocaleString('en-US',{maximumFractionDigits:0});
}
export function userAscension(v:unknown):number|null {
  const n=numeric(v);return n!==null&&Number.isInteger(n)&&n>=0&&n<=6?n:null;
}
