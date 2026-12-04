import { relicContributions, type RelicLike, normalizeStat, PERCENT_STATS } from './relicRules';

// Live, version-specific game data. The API is a public static game-data
// index: no PATHBOUND user account records are transmitted to it.
export const GAME_DATA_VERSION='03907e798b46f9eb109a1f882055cdf49ce3d374';
export const GAME_DATA_ROOT='https://raw.githubusercontent.com/Mar-7th/StarRailRes/'+GAME_DATA_VERSION+'/index_new/en/';
export const GAME_ART_ROOT='https://raw.githubusercontent.com/Mar-7th/StarRailRes/'+GAME_DATA_VERSION+'/';
export type GameCharacter = {id:string;name:string;portrait?:string;icon?:string;rarity?:number;path?:string;element?:string};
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
};
export type StatValue={stat:string;value:number};
export type Calculation={stats:StatValue[]; base:StatValue[]; character:GameCharacter;lightCone:GameCone|null;notes:string[]};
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
  catalogue:GameData;characterName:string;level:number;characterAscension:number|null;
  coneName?:string|null;coneLevel?:number|null;coneAscension?:number|null;relics:(RelicLike & {set_name?:string})[];
}):Calculation|null{
  const {catalogue,characterName,level,characterAscension,coneName,coneLevel,coneAscension,relics}=args;
  const character=matchGameCharacter(catalogue.characters,characterName);
  if(!character||!Number.isInteger(level)||level<1||level>80||characterAscension===null)return null;
  const charPromo=catalogue.character_promotions[character.id]?.values[characterAscension];
  if(!charPromo)return null;
  const charBase=toStats(charPromo,level);
  let cone:GameCone|null=null;let lcBase:Record<string,number>={HP:0,ATK:0,DEF:0};
  const notes:string[]=[];
  if(coneName){
    cone=matchGameCone(catalogue.light_cones,coneName)||null;
    if(!cone || !coneLevel || coneAscension==null)return null;
    const promotion=catalogue.light_cone_promotions[cone.id]?.values[coneAscension];
    if(!promotion)return null;
    lcBase=toStats(promotion,coneLevel);
  }
  const bonus=Object.fromEntries(relicContributions(relics).map(s=>[normalizeStat(s.stat),s.value]));
  const pieceCounts=new Map<string,number>();
  relics.forEach(r=>{const key=N(r.set_name);if(key)pieceCounts.set(key,(pieceCounts.get(key)||0)+1);});
  const setProperties:Record<string,string>={HPAddedRatio:'HP%',AttackAddedRatio:'ATK%',DefenceAddedRatio:'DEF%',SpeedAddedRatio:'SPD%',CriticalChanceBase:'CRIT Rate',CriticalDamageBase:'CRIT DMG',BreakDamageAddedRatioBase:'Break Effect',StatusProbabilityBase:'Effect Hit Rate',StatusResistanceBase:'Effect RES',HealRatioBase:'Outgoing Healing Boost',SPRatioBase:'Energy Regeneration Rate',PhysicalAddedRatio:'Physical DMG',FireAddedRatio:'Fire DMG',IceAddedRatio:'Ice DMG',ThunderAddedRatio:'Lightning DMG',WindAddedRatio:'Wind DMG',QuantumAddedRatio:'Quantum DMG',ImaginaryAddedRatio:'Imaginary DMG',ElationDamageAddedRatioBase:'Elation DMG'};
  const appliedSets:string[]=[];
  for(const set of Object.values(catalogue.relic_sets)){
    if((pieceCounts.get(N(set.name))||0)<2)continue;
    const effects=set.properties?.[0]||[];
    if(!effects.length)continue;
    for(const effect of effects){
      const stat=setProperties[effect.type];
      if(!stat||!Number.isFinite(effect.value))continue;
      bonus[stat]=(bonus[stat]||0)+effect.value*100;
      appliedSets.push(set.name+' (2-piece): '+stat+' +'+(effect.value*100).toFixed(1)+'%');
    }
  }
  // Relic bonuses are entered in DISPLAY units: 8.6 means 8.6%.
  const combined=(key:string)=>(charBase[key]||0)+(lcBase[key]||0);
  const formula=(key:string)=>combined(key)*(1+(bonus[key+'%']||0)/100)+(bonus[key]||0);
  const result:StatValue[]=[
    {stat:'HP',value:Math.floor(formula('HP')+1e-7)},
    {stat:'ATK',value:Math.floor(formula('ATK')+1e-7)},
    {stat:'DEF',value:Math.floor(formula('DEF')+1e-7)},
    {stat:'SPD',value:round(combined('SPD')*(1+(bonus['SPD%']||0)/100)+(bonus.SPD||0))},
    {stat:'CRIT Rate',value:round((charBase['CRIT Rate']||0)+(bonus['CRIT Rate']||0))},
    {stat:'CRIT DMG',value:round((charBase['CRIT DMG']||0)+(bonus['CRIT DMG']||0))}
  ];
  const extras=['Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation DMG'];
  extras.forEach(stat=>result.push({stat,value:round(bonus[stat]||0)}));
  notes.push('Character and Light Cone base growth plus entered relic stats and unconditional 2-piece set bonuses.');
  if(appliedSets.length)notes.push('Applied sets: '+appliedSets.join('; '));
  notes.push('Not included: conditional or 4-piece set bonuses, trace nodes, Light Cone passives, Eidolon effects or in-combat buffs.');
  notes.push('Displayed relic substats can differ from hidden in-game precision.');
  return {stats:result,base:Object.entries(charBase).map(([stat,value])=>({stat,value:round(value)})),
    character,lightCone:cone,notes};
}
export function sheetStatText(stat:string,value:number):string {
  if(PERCENT_STATS.has(stat))return value.toFixed(1)+'%';
  if(stat==='SPD')return value.toFixed(1);
  return value.toLocaleString('en-US',{maximumFractionDigits:0});
}
export function userAscension(v:unknown):number|null {
  const n=numeric(v);return n!==null&&Number.isInteger(n)&&n>=0&&n<=6?n:null;
}
