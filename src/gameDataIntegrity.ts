/**
 * Phase 6B — versioned game catalogue verification.
 *
 * Game data is a set of nine interdependent indexes. Never substitute a new
 * source/commit without validating all references and promotion/rank tables.
 * Source freshness is reported separately from data integrity and mechanical
 * combat coverage.
 */
import type {GameData} from './hsrStats';

export const REQUIRED_GAME_INDEXES=[
  'characters','character_promotions','light_cones','light_cone_promotions',
  'relic_sets','character_skill_trees','light_cone_ranks','character_skills',
  'character_ranks'
] as const;
export const MIN_CATALOGUE_COUNTS={
  characters:99,character_promotions:99,light_cones:172,
  light_cone_promotions:172,relic_sets:64,character_skill_trees:1990,
  light_cone_ranks:172,character_skills:806,character_ranks:654
} as const;
const GAME_PATHS=new Set(['Knight','Rogue','Mage','Warlock','Warrior','Shaman','Priest','Memory','Elation']);
const GAME_ELEMENTS=new Set(['Physical','Fire','Ice','Thunder','Wind','Quantum','Imaginary']);
export type IntegrityIssue={index:string;id:string;message:string};
export type IntegrityResult={
  counts:Record<string,number>;
  errors:IntegrityIssue[];
  warnings:IntegrityIssue[];
  safeToUse:boolean;
  datedSnapshot:boolean;
};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function validateGameData(data:unknown):IntegrityResult{
  const errors:IntegrityIssue[]=[];
  const warnings:IntegrityIssue[]=[];
  const counts:Record<string,number>={};
  if(!object(data))return {counts,errors:[{index:'root',id:'',message:'Expected catalogue object'}],warnings,safeToUse:false,datedSnapshot:true};
  for(const name of REQUIRED_GAME_INDEXES){
    const record=data[name];
    if(!object(record)){errors.push({index:name,id:'',message:'Missing or invalid required index'});counts[name]=0;continue;}
    counts[name]=Object.keys(record).length;
    if(counts[name]<(MIN_CATALOGUE_COUNTS[name]||0))warnings.push({index:name,id:'',message:`Count ${counts[name]} is below the pinned 2026-11-11 baseline ${MIN_CATALOGUE_COUNTS[name]}`});
  }
  if(errors.length)return {counts,errors,warnings,safeToUse:false,datedSnapshot:true};
  const d=data as unknown as GameData;
  for(const c of Object.values(d.characters)){
    if(!object(c)||typeof c.id!=='string'||typeof c.name!=='string'){
      errors.push({index:'characters',id:'?',message:'Invalid character identity'});continue;
    }
    if(!d.character_promotions[c.id]?.values?.length)errors.push({index:'character_promotions',id:c.id,message:'Missing character growth data'});
    if(!GAME_PATHS.has(c.path||''))warnings.push({index:'characters',id:c.id,message:'Unknown character Path '+c.path});
    if(!GAME_ELEMENTS.has(c.element||''))warnings.push({index:'characters',id:c.id,message:'Unknown character element '+c.element});
    for(const id of c.skills||[])if(!d.character_skills[id]?.params?.length)errors.push({index:'character_skills',id,message:'Missing ability coefficient table for '+c.id});
    for(const id of c.ranks||[])if(!d.character_ranks[id])errors.push({index:'character_ranks',id,message:'Missing Eidolon reference for '+c.id});
    for(const id of c.skill_trees||[])if(!d.character_skill_trees[id])errors.push({index:'character_skill_trees',id,message:'Missing trace reference for '+c.id});
  }
  for(const cone of Object.values(d.light_cones)){
    if(!object(cone)||typeof cone.id!=='string'||typeof cone.name!=='string'){
      errors.push({index:'light_cones',id:'?',message:'Invalid Light Cone identity'});continue;
    }
    if(!d.light_cone_promotions[cone.id]?.values?.length)errors.push({index:'light_cone_promotions',id:cone.id,message:'Missing Light Cone growth'});
    if(!d.light_cone_ranks[cone.id]?.params?.length)errors.push({index:'light_cone_ranks',id:cone.id,message:'Missing S1–S5 coefficient table'});
    else if(d.light_cone_ranks[cone.id].params?.length!==5)warnings.push({index:'light_cone_ranks',id:cone.id,message:'Expected five superimposition levels'});
  }
  const nicknames=Object.values(d.characters).filter(c=>/\{[^}]+\}/.test(c.name));
  if(nicknames.length)warnings.push({index:'characters',id:'',message:`${nicknames.length} variable-name character forms must be selected by game ID`});
  return {counts,errors,warnings,safeToUse:errors.length===0,datedSnapshot:true};
}
export const PATH_DISPLAY:Readonly<Record<string,string>>={
  Knight:'Preservation',Rogue:'Hunt',Mage:'Erudition',Warlock:'Nihility',
  Warrior:'Destruction',Shaman:'Harmony',Priest:'Abundance',
  Memory:'Remembrance',Elation:'Elation'
};
export const ELEMENT_DISPLAY:Readonly<Record<string,string>>={Thunder:'Lightning'};
export function gamePathLabel(value?:string):string{return PATH_DISPLAY[value||'']||value||'Unknown';}
export function gameElementLabel(value?:string):string{return ELEMENT_DISPLAY[value||'']||value||'Unknown';}
