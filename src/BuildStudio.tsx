import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, BarChart3, BookOpen, Check, ChevronDown, CircleHelp, Gem, Pencil, Plus, RefreshCw, Search, Settings2, ShieldCheck, Sparkles, Sword, Target, Users, X } from 'lucide-react';
import { supabase } from './supabase';
import {MAIN_STATS, PERCENT_STATS, normalizeStat, readSubstats, validateRelic, relicContributions, formatStat, resolveEquippedSets, resolveRelicSet, readRelicSetId, relicSetMetadata, relicSetFitsSlot, relicSetsForSlot} from './relicRules';
import {mainStatValue, mainStatText} from './relicMainStats';
import {GAME_DATA_ROOT, GAME_ART_ROOT, calculateSheet, effectiveAscension, legalAscension, matchGameCone, sheetStatText, userAscension, type GameData} from './hsrStats';
import {isStatTrace,unlockedTraceIds,type TraceTreeNode} from './hsrEffects';
import HsrCatalogue from './HsrCatalogue';
import {validateGameData} from './gameDataIntegrity';
import {calculateCombat,COMBAT_STATS,DEFAULT_CONDITIONS,sanitizeScenario,type CombatBuff,type CombatConditions,type CombatStat} from './combatStats';
import {COMBAT_RULES,type RuleCondition} from './effectRules';
import {calculateDirectDamage,DEFAULT_DAMAGE_SCENARIO,sanitizeDamageScenario,type DamageScenario} from './damagePreview';
import {HIT_PROFILES,resolveHitProfile} from './hitProfiles';
import {calculateSpecialDamage,DEFAULT_SPECIAL_SCENARIO,sanitizeSpecialScenario,BREAK_LEVEL_MULTIPLIERS,type SpecialDamageScenario,type SpecialDamageKind} from './specialDamage';
import {getTeamAbilities,calculateTeamEffects,readTeamAbilityState,resolveTeamMembers,unresolvedTeamMembers,type TeamAbility} from './teamBuffs';
import {DEFAULT_MECHANIC_SETTINGS,sanitizeMechanicSettings,type MechanicSettings} from './mechanicSequences';
import MechanicsPanel from './MechanicsPanel';
import {TraceEditor,SubstatEditor,BuildStatEditor,LinkedSelect} from './EditorFields';
import {majorTraceParameters,majorTraceStatEffects,characterTalentStatEffects} from './hsrEffects';

type Row = {id:string;[key:string]:unknown};
type Character = Row & {name:string;level?:number|null;eidolons?:number|null;path?:string|null;element?:string|null;trace_levels?:unknown;progress?:unknown;source_metadata?:unknown};
type Cone = Row & {name:string;level?:number|null;superimposition?:number|null;equipped_character_id?:string|null;source_metadata?:unknown};
type Relic = Row & {set_name:string;source_metadata?:unknown;slot:string;level?:number|null;rarity?:number|null;main_stat?:string|null;main_stat_value?:number|null;substats?:unknown;equipped_character_id?:string|null};
type Build = Row & {name:string;character_id?:string|null;sheet_stats?:unknown;target_stats?:unknown;status?:string|null;role?:string|null;light_cone_summary?:string|null;relic_set_summary?:string|null;planar_set_summary?:string|null;main_stats_summary?:string|null;notes?:string|null;source_metadata?:unknown};
type TeamRow = Row & {name:string;members?:unknown};
type CatalogueCharacter = {id:string;name:string;icon?:string;portrait?:string;element?:string;path?:string;skills?:string[];ranks?:string[]};
type Modal = 'progress'|'build'|'cone'|'head'|'hands'|'body'|'feet'|'sphere'|'rope'|null;
const SLOT_NAMES:Record<string,string>={head:'Head',hands:'Hands',body:'Body',feet:'Feet',sphere:'Planar Sphere',rope:'Link Rope'};
const SLOTS=['head','hands','body','feet','sphere','rope'] as const;
const ASSETS='https://vizualabstract.github.io/StarRailStaticAPI/assets/';
const INDEX='https://vizualabstract.github.io/StarRailStaticAPI/db/en/characters.json';
const simplify=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const asset=(s:unknown)=>typeof s==='string'&&/^(icon|image)\/[a-zA-Z0-9_\/-]+\.png$/.test(s)?ASSETS+s:undefined;
const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const statLines=(value:unknown):{stat:string;value:string}[]=>{
  if(Array.isArray(value))return value.map(x=>isObject(x)?{stat:String(x.stat||x.name||x.label||'Stat'),value:String(x.value??x.amount??'')}:{stat:'Stat',value:String(x)}).slice(0,30);
  if(isObject(value))return Object.entries(value).map(([stat,v])=>({stat,value:String(v)})).slice(0,30);
  return [];
};
const parseBuildStats=(raw:string)=>{const rows:unknown=JSON.parse(raw||'[]');if(!Array.isArray(rows))throw Error('Saved stat format unavailable.');if(rows.some(r=>isObject(r)&&'stat' in r&&(!String(r.stat??'').trim()||!String(r.value??r.amount??'').trim())))throw Error('Choose a stat and enter its value, or remove the unfinished row.');return rows;};
const val=(v:unknown)=>v==null||v===''?'—':String(v);

export default function BuildStudio({accountId,userId,onManage}:{accountId:string;userId:string;onManage:(v:'characters'|'cones'|'relics')=>void}){
  const [characters,setCharacters]=useState<Character[]>([]);
  const [cones,setCones]=useState<Cone[]>([]);
  const [relics,setRelics]=useState<Relic[]>([]);
  const [builds,setBuilds]=useState<Build[]>([]);
  const [selectedBuildId,setSelectedBuildId]=useState('');
  const [editingBuildId,setEditingBuildId]=useState<string|null>(null);
  const [teams,setTeams]=useState<TeamRow[]>([]);
  const [catalogue,setCatalogue]=useState<CatalogueCharacter[]>([]);
  const [gameData,setGameData]=useState<GameData|null>(null);
  const [catalogueOpen,setCatalogueOpen]=useState(false);
  const [gameDataError,setGameDataError]=useState('');
  const [selected,setSelected]=useState('');
  const [query,setQuery]=useState('');
  const [modal,setModal]=useState<Modal>(null);
  const [editMode,setEditMode]=useState<'choose'|'edit'|'new'>('choose');
  const [editingItem,setEditingItem]=useState<string>('');
  const [form,setForm]=useState<Record<string,string>>({});
  const [combatVisible,setCombatVisible]=useState(false);
  const [combatConditions,setCombatConditions]=useState<CombatConditions>(DEFAULT_CONDITIONS);
  const [combatBuffs,setCombatBuffs]=useState<CombatBuff[]>([]);
  const [damageSettings,setDamageSettings]=useState<DamageScenario>(DEFAULT_DAMAGE_SCENARIO);
  const [selectedHit,setSelectedHit]=useState('manual');
  const [specialSettings,setSpecialSettings]=useState<SpecialDamageScenario>(DEFAULT_SPECIAL_SCENARIO);
  const [mechanicId,setMechanicId]=useState('');
  const [mechanicSettings,setMechanicSettings]=useState<MechanicSettings>(DEFAULT_MECHANIC_SETTINGS);
  const [combatPresetName,setCombatPresetName]=useState('Default combat scenario');
  const [combatSavedNotice,setCombatSavedNotice]=useState('');
  const [selectedTeam,setSelectedTeam]=useState('');
  const [abilitySelections,setAbilitySelections]=useState<Record<string,{level:number;enabled:boolean}>>({});
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const reload=useCallback(async()=>{
    if(!supabase)return;
    const client=supabase;setLoading(true);setError('');
    const tables=['characters','light_cones','relics','character_builds','teams'] as const;
    const results=await Promise.all(tables.map(table=>client.from(table).select('*').eq('user_id',userId).eq('game_account_id',accountId)));
    const failed=results.find(r=>r.error);
    if(failed?.error)setError(failed.error.message);
    else {setCharacters(results[0].data as Character[]);setCones(results[1].data as Cone[]);setRelics(results[2].data as Relic[]);setBuilds(results[3].data as Build[]);setTeams(results[4].data as TeamRow[]);}
    setLoading(false);
  },[userId,accountId]);
  useEffect(()=>{setSelected('');setModal(null);void reload();},[reload]);
  useEffect(()=>{setCombatVisible(false);setCombatConditions({...DEFAULT_CONDITIONS});setCombatBuffs([]);setDamageSettings({...DEFAULT_DAMAGE_SCENARIO});setSpecialSettings({...DEFAULT_SPECIAL_SCENARIO});setMechanicId('');setMechanicSettings({...DEFAULT_MECHANIC_SETTINGS});setSelectedHit('manual');setCombatPresetName('Default combat scenario');setCombatSavedNotice('');setSelectedTeam('');setAbilitySelections({});},[selected,accountId]);
  useEffect(()=>{
    const controller=new AbortController();
    const read=async(name:string)=>{
      const response=await fetch(GAME_DATA_ROOT+name+'.json',{signal:controller.signal});
      if(!response.ok)throw Error('Game data request failed: '+name);
      return response.json();
    };
    Promise.all([read('characters'),read('character_promotions'),read('light_cones'),read('light_cone_promotions'),read('relic_sets'),read('character_skill_trees'),read('light_cone_ranks'),read('character_skills'),read('character_ranks')])
      .then(([characters,character_promotions,light_cones,light_cone_promotions,relic_sets,character_skill_trees,light_cone_ranks,character_skills,character_ranks])=>{
        const data:GameData={characters,character_promotions,light_cones,light_cone_promotions,relic_sets,character_skill_trees,light_cone_ranks,character_skills,character_ranks};
        const integrity=validateGameData(data);
        if(!integrity.safeToUse)throw Error('Pinned HSR catalogue failed reference-integrity checks: '+integrity.errors.slice(0,3).map(e=>e.message+' ('+e.id+')').join('; '));
        setGameData(data);setCatalogue(Object.values(data.characters));
        setGameDataError('');
      }).catch(e=>{if(!controller.signal.aborted)setGameDataError(e instanceof Error?e.message:'Game-data catalogue unavailable');});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{if(!characters.some(c=>c.id===selected))setSelected(characters[0]?.id||'');},[characters,selected]);

  const character=characters.find(c=>c.id===selected);
  const charMeta=isObject(character?.source_metadata)?character.source_metadata:{};
  const characterGameId=typeof charMeta.game_character_id==='string'?charMeta.game_character_id:null;
  const metadata=character?(characterGameId?gameData?.characters[characterGameId]:undefined)||catalogue.find(c=>simplify(c.name)===simplify(character.name)):undefined;
  const portrait=metadata?.portrait?GAME_ART_ROOT+metadata.portrait:asset(metadata?.icon);
  const icon=metadata?.icon?GAME_ART_ROOT+metadata.icon:undefined;
  const visible=useMemo(()=>characters.filter(c=>c.name.toLowerCase().includes(query.toLowerCase())),[characters,query]);
  const cone=cones.find(c=>c.equipped_character_id===selected);
  const equipped=(slot:string)=>relics.find(r=>r.equipped_character_id===selected&&r.slot===slot);
  const characterBuilds=builds.filter(b=>b.character_id===selected).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  const unlinkedBuilds=builds.filter(b=>!b.character_id||!characters.some(c=>c.id===b.character_id));
  const build=characterBuilds.find(b=>b.id===selectedBuildId)??characterBuilds[0];
  const [unlinkedChoice,setUnlinkedChoice]=useState('');
  const buildSource=isObject(build?.source_metadata)?build.source_metadata:{};
  const buildLinks=isObject(buildSource.equipment_links)?buildSource.equipment_links:{};
  const equipmentOptions=(slot:string)=>slot==='cone'?cones.map(c=>({id:c.id,name:c.name+' · S'+val(c.superimposition)})):relics.filter(r=>r.slot===slot).map(r=>({id:r.id,name:r.set_name+' · +'+val(r.level)+' · '+val(r.main_stat)}));
  const stats=statLines(build?.sheet_stats);
  const targets=statLines(build?.target_stats);
  const storedScenario=isObject(build?.source_metadata)?build.source_metadata.combat_scenario:undefined;
  useEffect(()=>{
    const recovered=sanitizeScenario(storedScenario);
    setCombatConditions(recovered.conditions);
    setCombatBuffs(recovered.buffs);
    setDamageSettings(sanitizeDamageScenario(isObject(storedScenario)?storedScenario.damage:undefined));
    setSpecialSettings(sanitizeSpecialScenario(isObject(storedScenario)?storedScenario.special_damage:undefined));
    setMechanicSettings(sanitizeMechanicSettings(isObject(storedScenario)?storedScenario.mechanic_settings:undefined));
    setMechanicId(isObject(storedScenario)&&typeof storedScenario.mechanic_id==='string'?storedScenario.mechanic_id:'');
    setSelectedHit(isObject(storedScenario)&&typeof storedScenario.hit_profile==='string'?storedScenario.hit_profile:'manual');
    setCombatPresetName(isObject(storedScenario)&&typeof storedScenario.name==='string'?storedScenario.name:'Default combat scenario');
    setSelectedTeam(isObject(storedScenario)&&typeof storedScenario.team_id==='string'?storedScenario.team_id:'');
    const entries=readTeamAbilityState(isObject(storedScenario)?storedScenario.team_abilities:undefined);
    setAbilitySelections(Object.fromEntries(entries.map(a=>[a.id,{level:a.level,enabled:a.enabled}])));
    setCombatSavedNotice('');
  },[selected,build?.id,storedScenario]);

  const equippedRelics=relics.filter(r=>r.equipped_character_id===selected);
  const bonuses=relicContributions(equippedRelics);
  const characterProgress=isObject(character?.progress)?character.progress:{};
  const coneMeta=isObject(cone?.source_metadata)?cone.source_metadata:{};
  const coneGameId=typeof coneMeta.game_light_cone_id==='string'?coneMeta.game_light_cone_id:null;
  const charAscension=character?effectiveAscension(Number(character.level),userAscension(characterProgress.ascension)):null;
  const coneAscension=cone?effectiveAscension(Number(cone.level),userAscension(coneMeta.ascension)):null;
  const calculated=gameData&&character?calculateSheet({catalogue:gameData,characterName:character.name,characterId:characterGameId,level:Number(character.level),characterAscension:charAscension,coneName:cone?.name,coneId:coneGameId,coneLevel:cone?.level,coneAscension,coneSuperimposition:cone?.superimposition,eidolons:character.eidolons,traceLevels:character.trace_levels,relics:equippedRelics}):null;
  const computedSheet=calculated?.stats||[];
  const currentTeam=teams.find(t=>t.id===selectedTeam);
  const teamMembers=resolveTeamMembers(currentTeam?.members,characters);
  const missingTeamMembers=unresolvedTeamMembers(currentTeam?.members,characters);
  const teamAbilities=gameData?getTeamAbilities(teamMembers.map(c=>{const owned=characters.find(x=>x.id===c.id);const meta=isObject(owned?.source_metadata)?owned.source_metadata:{};return {...c,trace_levels:owned?.trace_levels,gameCharacterId:typeof meta.game_character_id==='string'?meta.game_character_id:null};}),gameData,
    Object.entries(abilitySelections).map(([id,chosen])=>({id,casterId:id.split(':')[0],casterName:'',skillId:id.split(':')[1],label:'',needsCasterSheet:false,...chosen}))):[];
  const casterStats:Record<string,{ATK?:number;Elation?:number}>={};
  const casterSheets:Record<string,NonNullable<ReturnType<typeof calculateSheet>>>={};
  if(gameData)for(const member of teamMembers){
    const owned=characters.find(c=>c.id===member.id);
    if(!owned)continue;
    const ownCone=cones.find(c=>c.equipped_character_id===member.id);
    const ownProgress=isObject(owned.progress)?owned.progress:{};
    const ownConeData=isObject(ownCone?.source_metadata)?ownCone.source_metadata:{};
    const ownSheet=calculateSheet({
      catalogue:gameData,characterName:owned.name,characterId:typeof (isObject(owned.source_metadata)?owned.source_metadata.game_character_id:null)==='string'?String((owned.source_metadata as Record<string,unknown>).game_character_id):null,level:Number(owned.level),
      characterAscension:effectiveAscension(Number(owned.level),userAscension(ownProgress.ascension)),
      coneName:ownCone?.name,coneId:typeof ownConeData.game_light_cone_id==='string'?ownConeData.game_light_cone_id:null,coneLevel:ownCone?.level,
      coneAscension:ownCone?effectiveAscension(Number(ownCone.level),userAscension(ownConeData.ascension)):null,
      coneSuperimposition:ownCone?.superimposition,eidolons:owned.eidolons,traceLevels:owned.trace_levels,
      relics:relics.filter(r=>r.equipped_character_id===member.id)
    });
    if(ownSheet){
      casterSheets[member.id]=ownSheet;
      casterStats[member.id]=Object.fromEntries(ownSheet.stats.filter(v=>v.stat==='ATK'||v.stat==='Elation').map(v=>[v.stat,v.value]));
    }
  }
  if(gameData){
    // Read source stats from a separate non-Zone pass. Do not feed the
    // resulting Zone buff back into its own conversion or other sources.
    const sourceSnapshot={...casterStats};
    for(const member of teamMembers){
      const sheet=casterSheets[member.id],owned=characters.find(c=>c.id===member.id);
      if(!sheet||!owned)continue;
      const progress=isObject(owned.progress)?owned.progress:{};
      const asc=effectiveAscension(Number(owned.level),userAscension(progress.ascension));
      const localParams=asc===null?{}:majorTraceParameters(sheet.character.skill_trees,gameData.character_skill_trees,owned.trace_levels,asc);
      const coneRow=cones.find(c=>c.equipped_character_id===member.id);
      const preTeam=calculateTeamEffects({targetId:member.id,abilities:teamAbilities.filter(a=>a.skillId!=='150202'),data:gameData,casterStats:sourceSnapshot});
      const sets=resolveEquippedSets(relics.filter(r=>r.equipped_character_id===member.id),gameData.relic_sets);
      const local=calculateCombat(sheet,sets.ids,member.id===selected?combatConditions:DEFAULT_CONDITIONS,member.id===selected?combatBuffs:[],{characterId:sheet.character.id,eidolons:Number(owned.eidolons)||0,lightConeId:sheet.lightCone?.id,superimposition:coneRow?.superimposition,lightConePathEligible:!sheet.lightCone||sheet.lightCone.path===sheet.character.path,gameData},preTeam.effects);
      const extra=[...majorTraceStatEffects(sheet.character.id,localParams,local.stats).filter(e=>e.stat==='Elation'),...characterTalentStatEffects(sheet.character.id,owned.trace_levels,gameData.character_skills,local.stats)];
      casterStats[member.id]={ATK:sourceSnapshot[member.id]?.ATK,Elation:(local.stats.find(v=>v.stat==='Elation')?.value??0)+extra.filter(e=>e.stat==='Elation').reduce((n,e)=>n+e.value,0)};
    }
  }
  const teamEffects=gameData&&teamMembers.some(m=>m.id===selected)?calculateTeamEffects({targetId:selected,abilities:teamAbilities,data:gameData,casterStats}):{effects:[],damageEffects:[],otherEffects:[],warnings:[]};
  const resolvedRelicSets=gameData?resolveEquippedSets(equippedRelics,gameData.relic_sets):{ids:[],warnings:[]};
  const majorParams=gameData&&calculated&&charAscension!==null?majorTraceParameters(calculated.character.skill_trees,gameData.character_skill_trees,character?.trace_levels,charAscension):{};
  const combatBeforeMajor=calculated?calculateCombat(calculated,resolvedRelicSets.ids,combatConditions,combatBuffs,{characterId:calculated.character.id,eidolons:Number(character?.eidolons)||0,lightConeId:calculated.lightCone?.id,superimposition:cone?.superimposition,lightConePathEligible:!calculated.lightCone||calculated.lightCone.path===calculated.character.path,gameData:gameData||undefined},teamEffects.effects):null;
  const combatResult=combatBeforeMajor&&calculated?(()=>{
    const extra=[...majorTraceStatEffects(calculated.character.id,majorParams,combatBeforeMajor.stats).filter(e=>e.stat==='Elation'),...characterTalentStatEffects(calculated.character.id,character?.trace_levels,gameData?.character_skills??{},combatBeforeMajor.stats)];
    return {...combatBeforeMajor,stats:combatBeforeMajor.stats.map(x=>({...x,value:x.value+extra.filter(e=>e.stat===x.stat).reduce((n,e)=>n+e.value,0)})),effects:[...combatBeforeMajor.effects,...extra.map(e=>({stat:'Elation' as const,value:e.value,source:e.origin}))]};
  })():null;
  const hitProfiles=calculated?HIT_PROFILES.filter(p=>p.characterId===calculated.character.id):[];
  const resolvedHit=calculated&&gameData&&selectedHit!=='manual'
    ?resolveHitProfile(selectedHit,calculated.character.id,gameData.character_skills,character?.trace_levels):null;
  const damageInput:DamageScenario={...damageSettings,attackerLevel:Number(character?.level)||80,
    ...(resolvedHit?{multiplier:resolvedHit.multiplier,scalingStat:resolvedHit.profile.scalingStat,element:resolvedHit.profile.element}:{})};
  const directHit=calculated&&combatResult&&(selectedHit==='manual'||resolvedHit)?calculateDirectDamage({
    stats:combatResult.stats,
    scenario:damageInput,
    effects:teamEffects.damageEffects
  }):null;
  const changeDamageSetting=<K extends keyof DamageScenario>(key:K,value:DamageScenario[K])=>
    setDamageSettings(previous=>({...previous,[key]:value}));
  const changeSpecialSetting=<K extends keyof SpecialDamageScenario>(key:K,value:SpecialDamageScenario[K])=>
    setSpecialSettings(previous=>({...previous,[key]:value}));
  const specialLevelFactor=BREAK_LEVEL_MULTIPLIERS[Number(character?.level)];
  const specialInput={
    ...specialSettings,
    ...(specialSettings.kind!=='dot'&&specialLevelFactor?{levelMultiplier:specialLevelFactor}:{})
  };
  const specialResult=calculated&&combatResult&&(specialSettings.kind==='dot'||specialLevelFactor)
    ?calculateSpecialDamage({stats:combatResult.stats,enemy:damageInput,scenario:specialInput,effects:teamEffects.damageEffects})
    :null;
  const availableCombatRules=COMBAT_RULES.filter(rule=>rule.source==='relic'
    ?resolvedRelicSets.ids.filter(id=>id===rule.sourceId).length>=(rule.requiredPieces||2)
    :calculated?.lightCone?.id===rule.sourceId&&calculated.lightCone.path===calculated.character.path);
  const setCombatCondition=(condition:RuleCondition,value:boolean|number)=>setCombatConditions(prev=>({...prev,[condition]:value}));
  const statNodes=(gameData&&metadata?.id?metadata.id:null)?(gameData?.characters[metadata!.id]?.skill_trees||[]).map(id=>gameData?.character_skill_trees[id]).filter((node):node is TraceTreeNode=>!!node&&isStatTrace(node))||[]:[];
  const unlocked=unlockedTraceIds(character?.trace_levels);
  const calcReason=!gameData?'Game-data catalogue unavailable':!character?'No selected character':!calculated?'Missing compatible character/Light Cone data, level or ascension stage':'Base and equipment formulas available';
  const isEquipment=modal!==null&&modal!=='progress'&&modal!=='build';
  const available=modal==='cone'?cones:relics.filter(r=>r.slot===modal);
  const current=modal==='cone'?cone:modal&&isEquipment?equipped(modal):undefined;
  const field=(key:string,label:string,kind:'text'|'number'|'textarea'|'select'='text',options:string[]=[])=>(
    <label className={'studio-form-field '+(kind==='textarea'?'wide':'')} key={key}>
      <span>{label}</span>
      {kind==='textarea'?<textarea rows={5} value={form[key]??''} onChange={e=>setForm({...form,[key]:e.target.value})}/>:
       kind==='select'?<select value={form[key]??''} onChange={e=>setForm({...form,[key]:e.target.value})}>{options.map(s=><option key={s} value={s}>{s}</option>)}</select>:
       <input type={kind} value={form[key]??''} onChange={e=>setForm({...form,[key]:e.target.value})}/>}
    </label>);

  const openProgress=()=>{
    if(!character)return;
    setForm({level:String(character.level??''),eidolons:String(character.eidolons??''),ascension:String(charAscension??''),trace_levels:JSON.stringify(character.trace_levels??{},null,2)});
    setError('');setModal('progress');
  };
  const openBuildEditor=(entry?:Build)=>{
    const meta=isObject(entry?.source_metadata)?entry.source_metadata:{};
    const links=isObject(meta.equipment_links)?meta.equipment_links:{};
    setEditingBuildId(entry?.id??null);
    setForm({name:entry?.name||character?.name+' — '+(characterBuilds.length?'New Build':'Main Build'),status:entry?.status||'in_progress',role:entry?.role||'',light_cone_summary:entry?.light_cone_summary||'',relic_set_summary:entry?.relic_set_summary||'',planar_set_summary:entry?.planar_set_summary||'',main_stats_summary:entry?.main_stats_summary||'',sheet_stats:JSON.stringify(entry?.sheet_stats??[]),target_stats:JSON.stringify(entry?.target_stats??[]),notes:entry?.notes||'',...Object.fromEntries(['cone',...SLOTS].map(slot=>['link_'+slot,typeof links[slot]==='string'?links[slot]:'']))});
    setError('');setModal('build');
  };
  const openBuild=()=>openBuildEditor(build);
  const duplicateBuild=async()=>{
    if(!supabase||!build||busy)return;
    setBusy(true);setError('');setNotice('');
    try{
      const result=await supabase.from('character_builds').insert({user_id:userId,game_account_id:accountId,character_id:selected,name:build.name.slice(0,153)+' (copy)',status:build.status||'in_progress',role:build.role??null,light_cone_summary:build.light_cone_summary??null,relic_set_summary:build.relic_set_summary??null,planar_set_summary:build.planar_set_summary??null,main_stats_summary:build.main_stats_summary??null,sheet_stats:build.sheet_stats??[],target_stats:build.target_stats??[],notes:build.notes??null,source_metadata:build.source_metadata??{}}).select('id').single();
      if(result.error)throw Error(result.error.message);
      await reload();setSelectedBuildId(result.data.id);setNotice('Build duplicated. No equipment was moved or copied.');
    }catch(e){setError(e instanceof Error?e.message:'Duplicate failed');}finally{setBusy(false);}
  };
  const linkUnassignedBuild=async()=>{
    if(!supabase||!character||busy||!unlinkedBuilds.some(b=>b.id===unlinkedChoice))return;
    setBusy(true);setError('');
    try{const result=await supabase.from('character_builds').update({character_id:selected}).eq('id',unlinkedChoice).eq('user_id',userId).eq('game_account_id',accountId);
      if(result.error)throw Error(result.error.message);
      await reload();setSelectedBuildId(unlinkedChoice);setUnlinkedChoice('');setNotice('Existing build linked to '+character.name+'.');
    }catch(e){setError(e instanceof Error?e.message:'Unable to link build');}finally{setBusy(false);}
  };
  const deleteBuild=async()=>{
    if(!supabase||!build||busy||!window.confirm('Permanently delete '+build.name+'? Equipment and character records will remain.'))return;
    setBusy(true);setError('');
    try{const result=await supabase.from('character_builds').delete().eq('id',build.id).eq('user_id',userId).eq('game_account_id',accountId);
      if(result.error)throw Error(result.error.message);
      await reload();setSelectedBuildId('');setNotice('Saved build deleted. Inventory unchanged.');
    }catch(e){setError(e instanceof Error?e.message:'Delete failed');}finally{setBusy(false);}
  };
  const openEquipment=(slot:Modal)=>{
    setModal(slot);setEditMode('choose');setEditingItem('');setError('');
  };
  const editEquipment=(item:Cone|Relic|null)=>{
    if(!modal||!isEquipment)return;
    const isCone=modal==='cone';
    setEditingItem(item?.id||'');
    setEditMode(item?'edit':'new');
    const chosen=modal==='cone'?'head':modal;
    const oldMain=normalizeStat((item as Relic|null)?.main_stat);
    const allowed=MAIN_STATS[chosen as keyof typeof MAIN_STATS];
    const oldSubs=readSubstats((item as Relic|null)?.substats);
    const state:Record<string,string>=isCone?{
      name:(item as Cone|null)?.name||'',game_light_cone_id:isObject(item?.source_metadata)&&typeof item.source_metadata.game_light_cone_id==='string'?item.source_metadata.game_light_cone_id:gameData?matchGameCone(gameData.light_cones,(item as Cone|null)?.name||'')?.id||'':'',level:String(item?.level??''),superimposition:String((item as Cone|null)?.superimposition??1),
      ascension:String(effectiveAscension(Number(item?.level),userAscension(isObject((item as Cone|null)?.source_metadata)?(item as Cone).source_metadata&&((item as Cone).source_metadata as Record<string,unknown>).ascension:null))??''),
    }:{
      set_name:(item as Relic|null)?.set_name||'',
      game_relic_set_id:item&&!isCone?(readRelicSetId(item as Relic)||(gameData?resolveRelicSet(item as Relic,gameData.relic_sets)?.id:'')||''):'',
      slot:modal,
      level:String(item?.level??0),
      rarity:String((item as Relic|null)?.rarity??5),
      main_stat:allowed.includes(oldMain as typeof allowed[number])?oldMain:allowed[0],
      main_stat_value:String((item as Relic|null)?.main_stat_value??'')
    };
    oldSubs.forEach((sub,i)=>{state['sub'+i+'stat']=sub.stat;state['sub'+i+'value']=Number.isFinite(sub.value)?String(sub.value):'';});
    setForm(state);
  };
  const setMainStat=(stat:string)=>setForm(old=>{
    const next:Record<string,string>={...old,main_stat:stat};
    for(let i=0;i<4;i++){
      if(next['sub'+i+'stat']===stat){next['sub'+i+'stat']='';next['sub'+i+'value']='';}
    }
    return next;
  });
  const editorSubstats=()=> <SubstatEditor main={form.main_stat??''} value={JSON.stringify(Array.from({length:4},(_,i)=>({stat:form['sub'+i+'stat']||'',value:form['sub'+i+'value']??''})).filter(x=>x.stat))} onChange={value=>{
    try{const parsed=JSON.parse(value);if(!Array.isArray(parsed)||parsed.length>4)return;setForm(old=>{const next={...old};for(let i=0;i<4;i++){next['sub'+i+'stat']=String(parsed[i]?.stat??'');next['sub'+i+'value']=String(parsed[i]?.value??'');}return next;});}catch{}
  }}/>;
  const number=(key:string,min:number,max:number,required=false)=>{
    const raw=form[key]?.trim()??'';
    if(!raw){if(required)throw Error(key+' is required');return null;}
    const n=Number(raw);if(!Number.isFinite(n)||n<min||n>max||!Number.isInteger(n))throw Error(key+' must be a whole number from '+min+' to '+max);
    return n;
  };
  const saveForm=async()=>{
    if(!supabase||!character||!modal||busy)return;
    setBusy(true);setError('');setNotice('');
    try {
      let failed: {message:string}|null=null;
      if(modal==='progress'){
        let traces:unknown;try{traces=JSON.parse(form.trace_levels||'{}');}catch{throw Error('Trace levels must contain valid JSON');}
        if(!isObject(traces))throw Error('Trace levels must be a JSON object');
        if(!legalAscension(number('level',1,80,true)!,number('ascension',0,6,true)!))throw Error('The selected ascension stage does not support this character level.');
        const result=await supabase.from('characters').update({level:number('level',1,80),eidolons:number('eidolons',0,6),trace_levels:traces,progress:{...characterProgress,ascension:number('ascension',0,6,true)}})
          .eq('id',selected).eq('user_id',userId).eq('game_account_id',accountId);
        failed=result.error;
      }else if(modal==='build'){
        const name=form.name?.trim();if(!name)throw Error('Build name is required');
        const entry=editingBuildId?characterBuilds.find(b=>b.id===editingBuildId):undefined;
        if(editingBuildId&&!entry)throw Error('The build is no longer available for this character.');
        const meta=isObject(entry?.source_metadata)?entry.source_metadata:{};
        const previous=isObject(meta.equipment_links)?meta.equipment_links:{};
        const links={...previous};
        for(const slot of ['cone',...SLOTS]){const id=form['link_'+slot]||'';if(id&&id!==previous[slot]&&!equipmentOptions(slot).some(o=>o.id===id))throw Error('Invalid equipment link for '+slot);links[slot]=id;}
        const payload={name,character_id:selected,status:form.status||'in_progress',role:form.role||null,light_cone_summary:form.light_cone_summary||null,relic_set_summary:form.relic_set_summary||null,planar_set_summary:form.planar_set_summary||null,main_stats_summary:form.main_stats_summary||null,sheet_stats:parseBuildStats(form.sheet_stats||''),target_stats:parseBuildStats(form.target_stats||''),notes:form.notes||null,source_metadata:{...meta,equipment_links:links}};
        const result=await (entry?supabase.from('character_builds').update(payload).eq('id',entry.id).eq('user_id',userId).eq('game_account_id',accountId):supabase.from('character_builds').insert({...payload,user_id:userId,game_account_id:accountId})).select('id').single();
        failed=result.error;if(result.data)setSelectedBuildId(result.data.id);
      }else if(editMode!=='choose'){
        const isCone=modal==='cone';
        const previousRelic=relics.find(r=>r.id===editingItem);
        const selectedSet=gameData&&form.game_relic_set_id?gameData.relic_sets[form.game_relic_set_id]:null;
        const payload=isCone?{
          name:(gameData?.light_cones[form.game_light_cone_id]?.name||form.name)?.trim(),level:number('level',1,80),superimposition:number('superimposition',1,5),
          source_metadata:{...(isObject(cones.find(c=>c.id===editingItem)?.source_metadata)?cones.find(c=>c.id===editingItem)?.source_metadata as Record<string,unknown>:{}),ascension:number('ascension',0,6,true),game_light_cone_id:form.game_light_cone_id||null},
        }:{
          set_name:selectedSet?.name||form.set_name?.trim(),slot:modal,level:number('level',0,15),rarity:number('rarity',2,5),
          source_metadata:relicSetMetadata(previousRelic?.source_metadata,form.game_relic_set_id||null),
          main_stat:form.main_stat?.trim()||null,main_stat_value:mainStatValue(Number(form.rarity),Number(form.level),form.main_stat),
          substats:Array.from({length:4},(_,i)=>({stat:form['sub'+i+'stat']||'',raw:form['sub'+i+'value']||''})).filter(x=>x.stat).map(x=>{
            if(!x.raw.trim())throw Error('Enter a final value for '+x.stat);
            return {stat:x.stat,value:Number(x.raw)};
          })
        };
        if(!payload[isCone?'name':'set_name'])throw Error('Equipment name is required');
        if(!isCone){
          const knownSet=selectedSet||(gameData?resolveRelicSet({set_name:form.set_name},gameData.relic_sets):null);
          if(knownSet&&!relicSetFitsSlot(knownSet.id,modal))throw Error('Choose a set that matches this equipment slot.');
          if(payload.main_stat_value===null)throw Error('Automatic main stat values for this rarity are not yet supported. Choose a five-star relic; other rarities will be added after their coefficient tables are verified.');
          if(number('rarity',2,5,true)===5 && (number('level',0,15,true)===15) && (payload.substats??[]).length!==4)throw Error('A fully enhanced five-star relic requires four substats.');
          validateRelic(modal as keyof typeof MAIN_STATS,form.main_stat,payload.substats??[]);
        }
        if(isCone&&!legalAscension(number('level',1,80,true)!,number('ascension',0,6,true)!))throw Error('The selected ascension stage does not support this Light Cone level.');
        const table=isCone?'light_cones':'relics';
        const result=editingItem?await supabase.from(table).update(payload).eq('id',editingItem).eq('user_id',userId).eq('game_account_id',accountId):
          await supabase.from(table).insert({...payload,user_id:userId,game_account_id:accountId,equipped_character_id:current?null:selected});
        failed=result.error;
      }
      if(failed)throw Error(failed.message);
      await reload();setModal(null);setNotice(editMode==='new'&&isEquipment&&current?'Item saved to inventory without replacing your currently equipped item. Open this slot to equip the new one.':'Changes saved to your private cloud account.');
    }catch(err){setError(err instanceof Error?err.message:'Save failed');}
    finally{setBusy(false);}
  };
  const saveCombatScenario=async()=>{
    if(!supabase||!character||busy)return;
    if(!combatPresetName.trim()){setError('Give the combat scenario a name.');return;}
    if(combatBuffs.some(b=>!Number.isFinite(b.value)||Math.abs(b.value)>100000||!COMBAT_STATS.includes(b.stat))){
      setError('Fix invalid combat buff values before saving.');return;
    }
    setBusy(true);setError('');setCombatSavedNotice('');
    const metadata=isObject(build?.source_metadata)?build.source_metadata:{};
    const updated={...metadata,combat_scenario:{
      version:1,name:combatPresetName.trim().slice(0,120),
      conditions:combatConditions,buffs:combatBuffs.map(b=>({...b,label:b.label.slice(0,120)})),
      damage:sanitizeDamageScenario(damageSettings),special_damage:sanitizeSpecialScenario(specialSettings),
      mechanic_id:mechanicId,mechanic_settings:sanitizeMechanicSettings(mechanicSettings),hit_profile:selectedHit,
      team_id:selectedTeam,
      team_abilities:teamAbilities.map(a=>({casterId:a.casterId,skillId:a.skillId,level:a.level,enabled:a.enabled}))
    }};
    const result=await (build?supabase.from('character_builds').update({source_metadata:updated})
      .eq('id',build.id).eq('user_id',userId).eq('game_account_id',accountId):
      supabase.from('character_builds').insert({
        user_id:userId,game_account_id:accountId,character_id:selected,
        name:character.name+' — Main Build',source_metadata:updated
      })).select('id').single();
    if(result.error)setError(result.error.message);
    else {await reload();if(result.data)setSelectedBuildId(result.data.id);setCombatSavedNotice('Combat preset saved to your private cloud build.');}
    setBusy(false);
  };
  const addCatalogueCharacter=async(id:string)=>{
    if(!gameData||!supabase||busy)return;
    const entry=gameData.characters[id];
    if(!entry)return;
    if(characters.some(c=>isObject(c.source_metadata)&&c.source_metadata.game_character_id===id)){
      setNotice('This exact character form is already in this account.');return;
    }
    if(!entry.name.includes('{')&&characters.some(c=>simplify(c.name)===simplify(entry.name))){
      setNotice('Character already in this account.');return;
    }
    setBusy(true);setError('');setNotice('');
    const displayName=entry.name.includes('{')?`Trailblazer (${entry.path} · ${entry.element}) [${entry.id}]`:entry.name;
    const result=await supabase.from('characters').insert({
      user_id:userId,game_account_id:accountId,name:displayName,level:1,eidolons:0,
      path:entry.path,element:entry.element,progress:{ascension:0},trace_levels:{},
      source_metadata:{game_character_id:id}
    }).select('id').single();
    if(result.error)setError(result.error.message);
    else{await reload();setSelected(result.data.id);setCatalogueOpen(false);setNotice(displayName+' added to your private character roster.');}
    setBusy(false);
  };
  const addCatalogueCone=async(id:string)=>{
    if(!gameData||!supabase||busy)return;
    const entry=gameData.light_cones[id];
    if(!entry)return;
    setBusy(true);setError('');setNotice('');
    const result=await supabase.from('light_cones').insert({
      user_id:userId,game_account_id:accountId,name:entry.name,level:1,
      superimposition:1,source_metadata:{ascension:0,game_light_cone_id:id}
    });
    if(result.error)setError(result.error.message);
    else{await reload();setNotice(entry.name+' saved to your private Light Cone inventory. Equip it from the character slot.');}
    setBusy(false);
  };
  const assignGear=async(item:Cone|Relic|null)=>{
    if(!supabase||!character||!modal||!isEquipment||busy)return;
    setBusy(true);setError('');setNotice('');
    const table=modal==='cone'?'light_cones':'relics';
    try{
      if(item?.id===current?.id){setModal(null);return;}
      if(current){
        const res=await supabase.from(table).update({equipped_character_id:null}).eq('id',current.id).eq('user_id',userId).eq('game_account_id',accountId);
        if(res.error)throw Error(res.error.message);
      }
      if(item){
        const res=await supabase.from(table).update({equipped_character_id:selected}).eq('id',item.id).eq('user_id',userId).eq('game_account_id',accountId);
        if(res.error){
          if(current)await supabase.from(table).update({equipped_character_id:selected}).eq('id',current.id).eq('user_id',userId).eq('game_account_id',accountId);
          throw Error(res.error.message+' — Reload to verify your equipment assignment.');
        }
      }
      await reload();setModal(null);setNotice(item?'Equipment updated in Supabase.':'Equipment unequipped.');
    }catch(err){setError(err instanceof Error?err.message:'Equipment change failed');await reload();}
    finally{setBusy(false);}
  };

  return <section className="studio studio-v2">
    <div className="studio-topbar">
      <div><div className="studio-eyebrow"><Sparkles size={14}/> PATHBOUND · CHARACTER WORKSPACE</div>
        <h2>Build Studio <span className="studio-preview-tag">Visual editor</span></h2>
      </div>
      <div className="studio-top-actions"><button className="ghost" disabled={!gameData} onClick={()=>setCatalogueOpen(v=>!v)}><BookOpen size={15}/> {catalogueOpen?'Hide game library':'Game library'}</button><label className="studio-search"><Search size={15}/><input aria-label="Search character roster" placeholder="Search characters" value={query} onChange={e=>setQuery(e.target.value)}/></label><button className="ghost" onClick={()=>void reload()} disabled={busy||loading}><RefreshCw size={15}/> Refresh</button></div>
    </div>
    {gameData&&catalogueOpen&&<HsrCatalogue data={gameData} onClose={()=>setCatalogueOpen(false)} onAddCharacter={id=>void addCatalogueCharacter(id)} onAddCone={id=>void addCatalogueCone(id)} ownedCharacterNames={characters.map(c=>c.name)} ownedCharacterIds={characters.flatMap(c=>isObject(c.source_metadata)&&typeof c.source_metadata.game_character_id==='string'?[c.source_metadata.game_character_id]:[])} busy={busy}/>}
    {notice&&<div className="notice"><Check size={15}/>{notice}</div>}
    {error&&!modal&&<div className="alert error" role="alert">{error}</div>}
    <div className="studio-roster-strip" aria-label="Character roster">
      {visible.map(c=>{
        const meta=catalogue.find(m=>simplify(m.name)===simplify(c.name));
        return <button key={c.id} className={'studio-roster-chip '+(selected===c.id?'active':'')} onClick={()=>{setSelected(c.id);setModal(null);}}>
          {meta?.icon?<img src={GAME_ART_ROOT+meta.icon} alt=""/>:<span className="studio-roster-fallback">{c.name.slice(0,1)}</span>}
          <span>{c.name}</span>
        </button>;
      })}
      <button className="studio-roster-add" onClick={()=>onManage('characters')}><Plus size={15}/> Roster</button>
      {!loading&&!characters.length&&<span className="studio-help">No characters in this account yet. Your original roster will be imported during Phase 4.</span>}
    </div>
    {!character?<div className="studio-welcome"><Users size={35}/><h3>{loading?'Loading character data…':'Select a character to begin'}</h3><p>The legacy dashboard migration will populate your character roster in Phase 4. Your existing cloud records are preserved.</p></div>:
    <><div className="studio-panel">
      <div className="studio-card-header"><span><Target size={16}/> SAVED BUILDS</span><span>{characterBuilds.length} saved</span></div>
      <div className="tool-row"><LinkedSelect label="Selected build" value={build?.id??''} options={characterBuilds.map(b=>({id:b.id,name:b.name}))} placeholder="No saved build" onChange={id=>{if(id)setSelectedBuildId(id);}}/>
      <button disabled={busy} onClick={()=>openBuildEditor()}><Plus size={14}/> New build</button>
      {build&&<><button disabled={busy} onClick={openBuild}><Pencil size={14}/> Edit / rename</button><button disabled={busy} onClick={()=>void duplicateBuild()}>Duplicate</button><button disabled={busy} onClick={()=>void deleteBuild()}>Delete build</button></>}</div>
      {build&&<><p>{build.status?.replace(/_/g,' ')||'in progress'}{build.role?' · '+build.role:''}</p>{build.notes&&<p>{build.notes}</p>}
      {Object.entries(buildLinks).filter(([,id])=>id).map(([slot,id])=><p key={slot}>{slot==='cone'?'Light Cone':SLOT_NAMES[slot]??slot}: {equipmentOptions(slot).find(o=>o.id===id)?.name??'Unavailable saved equipment'}</p>)}</>}
      <small>Saved builds have independent targets, notes, equipment references and combat presets. Calculations and equipment cards still use the character's currently equipped inventory.</small>
      {unlinkedBuilds.length>0&&<div className="tool-row"><LinkedSelect label="Unassigned saved build" value={unlinkedChoice} options={unlinkedBuilds.map(b=>({id:b.id,name:b.name}))} onChange={setUnlinkedChoice} placeholder="Choose unassigned saved build"/><button disabled={busy||!unlinkedChoice} onClick={()=>void linkUnassignedBuild()}>Link to {character.name}</button></div>}
    </div><div className="studio-three">
      <div className="studio-left">
        <div className="studio-art-panel">
          {portrait?<img className="studio-character-art" src={portrait} alt={character.name+' artwork'}/>:<div className="studio-art-fallback"><Sparkles size={62}/><span>{character.name}</span></div>}
          <div className="studio-art-caption">{character.name}<span>{val(character.path||metadata?.path)} · {val(character.element||metadata?.element)}</span></div>
        </div>
        <button className="studio-feature-cone" onClick={()=>openEquipment('cone')}>
          <div className="studio-card-header"><span><Sword size={16}/> LIGHT CONE</span><Pencil size={14}/></div>
          <div className="studio-cone-content"><div className="studio-cone-symbol"><Sword size={34}/></div><div><strong>{cone?.name||'No Light Cone equipped'}</strong><small>{cone?'Level '+val(cone.level)+'  ·  S'+val(cone.superimposition):'Click to equip or create'}</small></div></div>
        </button>
      </div>
      <div className="studio-middle">
        <div className="studio-character-heading"><div className="studio-rarity">✦ ✦ ✦ ✦ ✦</div><h2>{character.name}</h2><button className="studio-edit-icon" onClick={openProgress} aria-label="Edit level, Eidolons and traces"><Pencil size={17}/></button>
          <div className="studio-character-meta">Lv {val(character.level)} · E{val(character.eidolons)} <span>{val(character.path||metadata?.path)}</span></div></div>
        <div className="studio-stats-title"><span>{calculated?'CALCULATED SHEET STATS (BASE + EQUIPMENT)':'RECORDED SHEET STATS'}</span><button onClick={openBuild}><Pencil size={13}/> Recorded values</button></div>
        <div className="studio-full-stats">
          {calculated?computedSheet.map(s=><div key={s.stat}><span>{s.stat}</span><strong>{sheetStatText(s.stat,s.value)}</strong></div>):stats.length?stats.map((s,i)=><div key={i}><span>{s.stat}</span><strong>{s.value||'—'}</strong></div>):
          <div className="studio-stats-empty"><BarChart3 size={22}/><p>No sheet stats recorded yet. Enter stats directly in Build Studio.</p><button className="ghost" onClick={openBuild}>Add recorded stats</button></div>}
        </div>
        <div className="studio-calc-disclaimer"><ShieldCheck size={14}/><span>{calculated?'Calculated from pinned character and Light Cone base data, relics, selected stat traces, and supported unconditional Light Cone and set bonuses. Conditional skills, combat effects, and Eidolons are NOT included.':'Using recorded sheet values, not automatic totals. '+calcReason+(gameDataError?' — '+gameDataError:'')}</span></div>
        <div className="studio-panel studio-applied">
          <div className="studio-card-header"><span><ShieldCheck size={14}/> APPLIED PERMANENT BONUSES</span><span className="studio-honest-tag">From saved build</span></div>
          {calculated?.effects.length?<div className="studio-stat-list">{calculated.effects.map((effect,i)=><div key={i}><span>{effect.origin} · {effect.stat}</span><strong>+{formatStat(effect.stat,effect.value)}</strong></div>)}</div>:
            <p className="studio-help">No supported passive, set, or unlocked trace bonuses currently applied.</p>}
        </div>
        <div className="studio-panel studio-bonuses">
          <div className="studio-card-header"><span><Gem size={14}/> EQUIPPED RELIC CONTRIBUTIONS</span><span className="studio-honest-tag">Auto-updated</span></div>
          {bonuses.length?<div className="studio-stat-list">{bonuses.map(s=><div key={s.stat}><span>{s.stat}</span><strong>+{formatStat(s.stat,s.value)}</strong></div>)}</div>:
            <p className="studio-help">Equip a relic and enter its main and substats to see automatic relic totals.</p>}
          <p className="studio-calculation-note">These are added relic stat values, not complete character sheet totals. Character/Light Cone base stats, set effects and traces are excluded until verified.</p>
        </div>
        <div className="studio-panel studio-traces">
          <div className="studio-card-header"><span>CHARACTER PROGRESSION & TRACES</span><button onClick={openProgress}><Pencil size={14}/> Edit</button></div>
          <div className="studio-progress-metrics"><span>Level <b>{val(character.level)}</b></span><span>Eidolons <b>E{val(character.eidolons)}</b></span></div>
          {statNodes.length?<p>{statNodes.filter(node=>unlocked.has(node.id)).length} / {statNodes.length} permanent stat nodes unlocked. Click Edit to toggle each node.</p>:
          <p>Stat trace nodes are unavailable until this character is found in the pinned game catalogue.</p>}
        </div>
        <div className="studio-panel studio-team-context">
          <div className="studio-card-header"><span><Users size={14}/> COMBAT STAT SCENARIO</span><span className="studio-honest-tag">Interactive preview</span></div>
          <p>Compare sheet stats with explicitly selected battle conditions and entered buffs. This is a stat preview—not a damage simulation or a full character rotation engine.</p>
          <button className="studio-opt-toggle studio-combat-open" onClick={()=>setCombatVisible(v=>!v)}>
            <BarChart3 size={16}/>{combatVisible?'Close combat stat comparison':'Open combat stat comparison'}<ChevronDown size={16}/>
          </button>
          {combatVisible&&<div className="studio-combat-editor">
            {!calculated?<p className="studio-help">Combat comparison requires a calculated sheet. Verify the character, Light Cone, and ascension fields first.</p>:<>
              <div className="studio-combat-conditions">
                <strong>Supported relic & Light Cone conditions</strong>
                {availableCombatRules.map(rule=><label key={rule.id}>
                   {rule.operation==='stacked'?<>{rule.title}<select value={Number(combatConditions[rule.condition])||0} onChange={e=>setCombatCondition(rule.condition,Number(e.target.value))}>
                     {Array.from({length:(rule.maxStacks||1)+1},(_,i)=>i).map(n=><option key={n} value={n}>{n} stack{n===1?'':'s'}</option>)}
                   </select></>:<>
                     <input type="checkbox" checked={combatConditions[rule.condition]===true} onChange={e=>setCombatCondition(rule.condition,e.target.checked)}/>
                     {rule.title}{rule.duration?' · '+rule.duration:''}
                   </>}
                 </label>)}
                 {availableCombatRules.length===0&&<p>No supported conditional rule for your currently equipped relics or Light Cone. Unsupported effects are not assumed active.</p>}
              </div>
              <div className="studio-combat-preset">
                <div className="studio-card-header"><span><Users size={14}/> TEAM-BUFF PRESET</span><span className="studio-honest-tag">Cloud-saved on this build</span></div>
                <label>Scenario name<input aria-label="Combat scenario name" value={combatPresetName} maxLength={120} onChange={e=>setCombatPresetName(e.target.value)}/></label>
                <p>Select a saved team and enable verified teammate skills below. You can still enter additional manual buffs for effects that aren't yet modeled.</p>
                <div className="studio-preset-actions">
                  <button className="primary" disabled={busy} onClick={()=>void saveCombatScenario()}><Check size={14}/> Save scenario</button>
                  {combatSavedNotice&&<small role="status">{combatSavedNotice}</small>}
                </div>
              </div>
              <div className="studio-auto-team">
                <div className="studio-card-header"><span><Users size={14}/> AUTOMATIC TEAMMATE BUFFS</span><span className="studio-honest-tag">Verified skills</span></div>
                <label className="studio-team-picker">Saved team
                  <select value={selectedTeam} onChange={e=>{setSelectedTeam(e.target.value);setAbilitySelections({});}}>
                    <option value="">Choose a team</option>
                    {teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
                {currentTeam&&<p>Linked roster members: {teamMembers.map(m=>m.name).join(' · ')||'None'}</p>}
                {missingTeamMembers.length>0&&<p className="studio-warning">Not linked to owned characters: {missingTeamMembers.join(', ')}. Open Teams and add or link these members to enable their supported buffs.</p>}
                {!teams.length&&<p>Create a team in the Teams tab to link actual teammates and their builds.</p>}
                {currentTeam&&!teamMembers.some(m=>m.id===selected)&&<p className="studio-warning">The selected character isn't in this team. Add them to the team before applying team buffs.</p>}
                {currentTeam&&teamMembers.some(m=>m.id===selected)&&<>
                  <p>Choose an ability's active state and exact trace level. Levels already recorded on the support character are filled automatically. A level of “Not set” never applies a bonus.</p>
                  {teamAbilities.filter(a=>a.casterId!==selected).map(ability=><div key={ability.id} className="studio-ability-line">
                    <label className="studio-ability-toggle">
                      <input type="checkbox" checked={ability.enabled} onChange={e=>setAbilitySelections(previous=>({...previous,[ability.id]:{level:ability.level,enabled:e.target.checked}}))}/>
                      <span>{ability.label}</span>
                    </label>
                    <select aria-label={ability.label+' level'} value={ability.level} onChange={e=>setAbilitySelections(previous=>({...previous,[ability.id]:{level:Number(e.target.value),enabled:ability.enabled}}))}>
                      <option value={0}>Not set</option>
                      {Array.from({length:gameData?.character_skills[ability.skillId]?.params?.length||0},(_,i)=>i+1).map(l=><option key={l} value={l}>Lv {l}</option>)}
                    </select>
                  </div>)}
                  {!teamAbilities.some(a=>a.casterId!==selected)&&<p>None of the currently supported teammate effects are available on this team yet.</p>}
                  {teamEffects.warnings.map((w,i)=><p className="studio-warning" key={i}>{w}</p>)}
                  {teamEffects.otherEffects.length>0&&<div className="studio-team-damage-effects"><strong>Damage effects (outside sheet stats)</strong>
                    {teamEffects.otherEffects.map((e,i)=><p key={i}>{e.source}: {e.description}</p>)}
                  </div>}
                  {teamEffects.effects.length>0&&<p>{teamEffects.effects.length} verified teammate stat bonus(es) applied to the preview.</p>}
                </>}
              </div>
              <div className="studio-combat-buffs">
                <div className="studio-card-header"><span>USER-ENTERED BUFFS</span><button onClick={()=>setCombatBuffs(b=>[...b,{id:crypto.randomUUID(),label:'Custom buff',stat:'ATK%',value:0,enabled:true}])}><Plus size={14}/> Add buff</button></div>
                {combatBuffs.map(buff=><div className="studio-combat-buff" key={buff.id}>
                  <label><input aria-label="Enable buff" type="checkbox" checked={buff.enabled} onChange={e=>setCombatBuffs(b=>b.map(x=>x.id===buff.id?{...x,enabled:e.target.checked}:x))}/></label>
                  <input aria-label="Buff name" placeholder="Source / buff name" value={buff.label} onChange={e=>setCombatBuffs(b=>b.map(x=>x.id===buff.id?{...x,label:e.target.value}:x))}/>
                  <select aria-label="Affected stat" value={buff.stat} onChange={e=>setCombatBuffs(b=>b.map(x=>x.id===buff.id?{...x,stat:e.target.value as CombatStat}:x))}>
                    {COMBAT_STATS.map(stat=><option key={stat} value={stat}>{stat}</option>)}
                  </select>
                  <input aria-label="Buff value" type="number" step="any" value={buff.value} onChange={e=>setCombatBuffs(b=>b.map(x=>x.id===buff.id?{...x,value:e.target.value===''?NaN:Number(e.target.value)}:x))}/>
                  <button aria-label="Remove buff" title="Remove buff" onClick={()=>setCombatBuffs(b=>b.filter(x=>x.id!==buff.id))}><X size={15}/></button>
                </div>)}
                <p>Enter actual percentage points (e.g. ATK% 40) or flat stat values. Buff effects are combat-only; they change no character or relic records. Save this scenario to your build if you'd like to reuse it.</p>
              </div>
              <div className="studio-combat-compare">
                <strong>Sheet vs Combat</strong>
                <div className="studio-combat-compare-header"><span>Stat</span><span>Sheet</span><span>Combat</span></div>
                {combatResult?.stats.map(row=>{
                  const sheetValue=calculated.stats.find(stat=>stat.stat===row.stat)?.value??0;
                  const changed=Math.abs(sheetValue-row.value)>0.00001;
                  return <div className={'studio-combat-compare-row '+(changed?'changed':'')} key={row.stat}>
                    <span>{row.stat}</span><span>{sheetStatText(row.stat,sheetValue)}</span><strong>{sheetStatText(row.stat,row.value)}</strong>
                  </div>;
                })}
              </div>
              {!!resolvedRelicSets.warnings.length&&<div className="alert error">{resolvedRelicSets.warnings.join(' · ')}</div>}
              {!!combatResult?.errors.length&&<div className="alert error">{combatResult.errors.join(' · ')}</div>}
              <div className="studio-special-damage">
                <div className="studio-card-header"><span><Sparkles size={15}/> SPECIAL DAMAGE ENGINE</span><span className="studio-honest-tag">Single-instance preview</span></div>
                <p>DoT, initial Weakness Break, and Super Break have their own formulas. This panel reuses the enemy settings above but never applies ordinary CRIT to special damage.</p>
                <label className="studio-special-mode">Damage type
                  <select value={specialSettings.kind} onChange={e=>changeSpecialSetting('kind',e.target.value as SpecialDamageKind)}>
                    <option value="dot">Ability-applied DoT tick</option>
                    <option value="weaknessBreak">Initial Weakness Break</option>
                    <option value="superBreak">Super Break conversion</option>
                  </select>
                </label>
                <div className="studio-damage-fields">
                  {specialSettings.kind==='dot'?<>
                    <label>Scaling attribute<select value={specialSettings.scalingStat} onChange={e=>changeSpecialSetting('scalingStat',e.target.value as SpecialDamageScenario['scalingStat'])}>
                      {(['ATK','HP','DEF'] as const).map(x=><option key={x} value={x}>{x}</option>)}
                    </select></label>
                    <label>Tick coefficient (%)<input type="number" min="0" step="1" value={specialSettings.attackMultiplier} onChange={e=>changeSpecialSetting('attackMultiplier',Number(e.target.value))}/></label>
                  </>:<>
                    {specialSettings.kind==='weaknessBreak'?<label>Enemy max Toughness (visible scale)
                      <input type="number" min="0" value={specialSettings.maxToughness} onChange={e=>changeSpecialSetting('maxToughness',Number(e.target.value))}/>
                    </label>:<label>Eligible Toughness removed (visible scale)
                      <input type="number" min="0" value={specialSettings.eligibleToughness} onChange={e=>changeSpecialSetting('eligibleToughness',Number(e.target.value))}/>
                    </label>}
                    <label>Break DMG bonus (%)<input type="number" min="-100" value={specialSettings.breakDamageBonus} onChange={e=>changeSpecialSetting('breakDamageBonus',Number(e.target.value))}/></label>
                    {specialSettings.kind==='superBreak'&&<>
                      <label>Source conversion (%)<input type="number" min="0" value={specialSettings.sourceMultiplier} onChange={e=>changeSpecialSetting('sourceMultiplier',Number(e.target.value))}/></label>
                      <label>Super Break DMG bonus (%)<input type="number" min="-100" value={specialSettings.superBreakBonus} onChange={e=>changeSpecialSetting('superBreakBonus',Number(e.target.value))}/></label>
                    </>}
                  </>}
                  <label>Damage element<select value={specialSettings.dotElement} onChange={e=>changeSpecialSetting('dotElement',e.target.value as SpecialDamageScenario['dotElement'])}>
                    {(['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'] as const).map(x=><option key={x} value={x}>{x}</option>)}
                  </select></label>
                </div>
                {specialSettings.kind!=='dot'&&<>
                  <label className="studio-damage-broken"><input type="checkbox" checked={specialSettings.sourceEnabled} onChange={e=>changeSpecialSetting('sourceEnabled',e.target.checked)}/>
                    {specialSettings.kind==='weaknessBreak'?'Confirm this hit depletes enemy Toughness':'Super Break enabling effect is active'}
                  </label>
                  {specialSettings.kind==='superBreak'&&<label className="studio-damage-broken">
                    <input type="checkbox" checked={specialSettings.allowPreBreak} onChange={e=>changeSpecialSetting('allowPreBreak',e.target.checked)}/>
                    Allow pre-Break conversion (only if the specific ability permits it)
                  </label>}
                </>}
                {specialSettings.kind!=='dot'&&!specialLevelFactor&&<p className="studio-warning">A verified level multiplier is not installed for character Lv {character?.level}. Break calculations are disabled to avoid assuming a Lv 80 coefficient.</p>}
                {specialResult?<><div className="studio-special-total"><span>{specialSettings.kind==='dot'?'One DoT tick':specialSettings.kind==='weaknessBreak'?'Initial Break instance':'One Super Break instance'}</span>
                  <strong>{Math.round(specialResult.damage).toLocaleString()}</strong></div>
                  <details className="studio-damage-breakdown"><summary>Special damage factors</summary>
                    {specialResult.components.map(item=><div key={item.label}><span>{item.label}</span><strong>{item.value.toFixed(4)}</strong></div>)}
                  </details>
                  {specialResult.warnings.map((w,i)=><p key={i} className="studio-calculation-note">{w}</p>)}
                </>:<p className="studio-warning">{specialSettings.kind==='weaknessBreak'&&damageInput.broken?
                  'Initial Break requires an unbroken enemy. Uncheck Enemy Toughness broken in the Direct Damage section.':
                  specialSettings.kind==='superBreak'&&!damageInput.broken&&!specialSettings.allowPreBreak?
                  'Super Break requires a Broken target unless an explicitly verified pre-Break exception is enabled.':
                  'Calculation unavailable: check the enabling effect, character level and inputs above.'}</p>}
                <p className="studio-calculation-note">Uses character Break Effect and applicable enemy DEF, RES and vulnerability. Ordinary DMG% and CRIT do not increase standard Break instances. Manual coefficients are scenario assumptions, not automatically verified character abilities.</p>
              </div>
              {gameData&&calculated&&combatResult&&
                <MechanicsPanel characterId={calculated.character.id} stats={combatResult.stats}
                  enemy={damageInput} skills={gameData.character_skills}
                  traceLevels={character?.trace_levels} majorTraceParams={majorParams} effects={teamEffects.damageEffects}
                  mechanicId={mechanicId} onSelectMechanic={setMechanicId}
                  settings={mechanicSettings} onSettings={setMechanicSettings}/>}
              <div className="studio-combat-sources">
                <strong>Applied combat effects</strong>
                {combatResult?.effects.length?combatResult.effects.map((effect,i)=><div key={i}>{effect.source}: {effect.stat} {effect.value>0?'+':''}{effect.value}</div>):<p>No scenario bonuses enabled. Combat and sheet stats match.</p>}
              </div>
              <div className="studio-damage-preview">
                <div className="studio-card-header"><span><Target size={15}/> SINGLE-HIT DIRECT DAMAGE</span><span className="studio-honest-tag">Scenario estimate</span></div>
                <p>Calculate one ordinary direct hit using the combat stats above. This is <b>not</b> a character rotation, DPS, Break, DoT or Elation simulation. Set the scaling and ability coefficient for the specific hit you're testing.</p>
                {hitProfiles.length>0&&<label className="studio-damage-hit-picker">Hit source
                  <select value={selectedHit} onChange={e=>setSelectedHit(e.target.value)}>
                    <option value="manual">Manual single hit</option>
                    {hitProfiles.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </label>}
                {selectedHit!=='manual'&&<p className="studio-calculation-note">
                  {resolvedHit?'Using verified '+resolvedHit.profile.label+' coefficient at recorded skill Lv '+resolvedHit.level+' ('+resolvedHit.multiplier.toFixed(1)+'%).':'Select the actual ability level in Character Progression before this hit can be calculated.'}
                </p>}
                <div className="studio-damage-fields">
                  <label>Scaling attribute<select value={damageInput.scalingStat} disabled={selectedHit!=='manual'} onChange={e=>changeDamageSetting('scalingStat',e.target.value as DamageScenario['scalingStat'])}>
                    {(['ATK','HP','DEF'] as const).map(stat=><option key={stat} value={stat}>{stat}</option>)}
                  </select></label>
                  <label>Attack element<select value={damageInput.element} disabled={selectedHit!=='manual'} onChange={e=>changeDamageSetting('element',e.target.value as DamageScenario['element'])}>
                    {(['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'] as const).map(element=><option key={element} value={element}>{element}</option>)}
                  </select></label>
                  <label>Hit scaling (%)<input type="number" min="0" max="5000" step="1" value={damageInput.multiplier} disabled={selectedHit!=='manual'} onChange={e=>changeDamageSetting('multiplier',Number(e.target.value))}/></label>
                  <label>Enemy level<input type="number" min="1" max="200" value={damageSettings.enemyLevel} onChange={e=>changeDamageSetting('enemyLevel',Number(e.target.value))}/></label>
                  <label>Enemy elemental RES (%)<input type="number" min="-100" max="100" step="1" value={damageSettings.enemyRes} onChange={e=>changeDamageSetting('enemyRes',Number(e.target.value))}/></label>
                  <label>Enemy DEF reduction (%)<input type="number" min="-100" max="100" step="1" value={damageSettings.defReduction} onChange={e=>changeDamageSetting('defReduction',Number(e.target.value))}/></label>
                  <label>DEF ignore (%)<input type="number" min="-100" max="100" step="1" value={damageSettings.defIgnore} onChange={e=>changeDamageSetting('defIgnore',Number(e.target.value))}/></label>
                  <label>RES penetration (%)<input type="number" min="-100" max="100" step="1" value={damageSettings.resPen} onChange={e=>changeDamageSetting('resPen',Number(e.target.value))}/></label>
                  <label>Enemy vulnerability (%)<input type="number" min="-100" max="1000" step="1" value={damageSettings.vulnerability} onChange={e=>changeDamageSetting('vulnerability',Number(e.target.value))}/></label>
                  <label>Other DMG bonus (%)<input type="number" min="-100" max="1000" step="1" value={damageSettings.dmgBonus} onChange={e=>changeDamageSetting('dmgBonus',Number(e.target.value))}/></label>
                </div>
                <label className="studio-damage-broken"><input type="checkbox" checked={damageSettings.broken} onChange={e=>changeDamageSetting('broken',e.target.checked)}/> Enemy Toughness broken</label>
                <p className="studio-calculation-note">Attacker level comes from your saved character. Elemental DMG, CRIT and ATK/HP/DEF use your current Combat Stats; other inputs are explicit assumptions. Active Yao Guang Ultimate RES PEN is included automatically when her verified ability is enabled in the selected team.</p>
                {directHit?<><div className="studio-damage-result">
                  <div><span>Non-CRIT</span><strong>{Math.round(directHit.nonCrit).toLocaleString()}</strong></div>
                  <div><span>CRIT</span><strong>{Math.round(directHit.crit).toLocaleString()}</strong></div>
                  <div><span>Expected hit</span><strong>{Math.round(directHit.average).toLocaleString()}</strong></div>
                </div>
                <details className="studio-damage-breakdown"><summary>Formula breakdown</summary>
                  {directHit.buckets.map(item=><div key={item.name}><span>{item.name}</span><strong>{item.value.toFixed(4)}</strong></div>)}
                  {directHit.effects.map((effect,i)=><p key={i}>{effect.source}: {effect.kind} {effect.value>0?'+':''}{effect.value}%</p>)}
                </details></>:<p className="studio-warning">Invalid damage input. Enter valid levels, a hit coefficient, and a calculated scaling stat.</p>}
              </div>
              <button className="ghost" onClick={()=>{setCombatConditions({...DEFAULT_CONDITIONS});setCombatBuffs([]);}}>Reset combat scenario</button>
              <p className="studio-calculation-note">Stat preview only. Selected Huohuo, Robin and Yao Guang abilities use pinned skill data, chosen ability levels and relevant caster stats. Other teammate abilities, unusual stacking, timing and rotations are not yet simulated. Buff activation is an explicit scenario assumption. Buffs entered here are manual scenario assumptions, not automatically validated against team skills.</p>
            </>}
          </div>}
        </div>
        <div className="studio-panel studio-targets">
          <div className="studio-card-header"><span><Target size={14}/> BUILD TARGETS</span><button onClick={openBuild}><Pencil size={14}/> Edit</button></div>
          {targets.length?<div className="studio-stat-list">{targets.map((s,i)=><div key={i}><span>{s.stat}</span><strong>{s.value}</strong></div>)}</div>:<p className="studio-help">No stat targets recorded.</p>}
        </div>

      </div>
      <div className="studio-right">
        <div className="studio-relic-title"><span><Gem size={17}/> EQUIPPED RELICS</span><small>Click to edit or swap</small></div>
        <div className="studio-relic-grid">
          {SLOTS.map(s=>{
            const r=equipped(s);
            const subs=statLines(r?.substats).slice(0,4);
            return <button key={s} className={'studio-relic-card '+(r?'filled':'empty')} onClick={()=>openEquipment(s)}>
              <div className="studio-card-header"><span><Gem size={15}/>{SLOT_NAMES[s]}</span><span>{r?'+'+val(r.level):'Empty'}</span></div>
              <div className="studio-relic-top"><div className="studio-relic-emblem"><Gem size={25}/></div><div className="studio-relic-name">{r?.set_name||'Select relic'}</div></div>
              <div className="studio-relic-mainstat"><span>{r?.main_stat||'Main stat'}</span><strong>{r?val(r.main_stat_value):'—'}</strong></div>
              <div className="studio-relic-subs">{subs.length?subs.map((line,i)=><div key={i}><span>{line.stat}</span><strong>{line.value}</strong></div>):<p>{r?'No substats recorded':'Choose from inventory or create a piece'}</p>}</div>
              <div className="studio-relic-footer">{r?'Relic data saved':'Equip / Add relic'}<span>{r?'✦'.repeat(Math.min(5,Math.max(0,Number(r.rarity)||0))):'+'}</span></div>
            </button>;
          })}
        </div>
        <p className="studio-score-note"><ShieldCheck size={13}/> Relic scores are intentionally hidden until stat-weight scoring is validated.</p>
      </div>
    </div></>}
    {modal&&character&&<div className="studio-overlay" onClick={()=>!busy&&setModal(null)}>
      <div className="studio-drawer studio-edit-drawer" role="dialog" aria-modal="true" aria-label="Build Studio editor" onClick={e=>e.stopPropagation()}>
        <div className="studio-drawer-top"><div><span className="studio-eyebrow">EDIT WITHOUT LEAVING BUILD STUDIO</span><h3>{modal==='progress'?'Character progression':modal==='build'?'Build and stat values':modal==='cone'?'Light Cone':SLOT_NAMES[modal]}</h3></div><button className="ghost" disabled={busy} onClick={()=>setModal(null)}><X size={16}/> Close</button></div>
        {error&&<div className="alert error" role="alert">{error}</div>}
        {modal==='progress'&&<><p>Update {character.name}'s level, Eidolons and trace details.</p>
          <div className="studio-form-grid">{field('level','Level (1–80)','number')}{field('ascension','Ascension stage (0–6)','number')}{field('eidolons','Eidolons (0–6)','number')}</div>
          <TraceEditor character={metadata??undefined} skills={gameData?.character_skills??{}} trees={gameData?.character_skill_trees??{}} value={form.trace_levels??'{}'} onChange={value=>setForm(old=>({...old,trace_levels:value}))} ascension={form.ascension===''?null:Number(form.ascension)}/>
          <div className="studio-eidolons-info">
            <h4>Eidolon effects — from game catalogue</h4>
            <p>Unlocking Eidolons records the character's actual E-level. Full effect descriptions are available here; effects without verified formulas aren't silently included in the calculated sheet.</p>
            {(metadata?.ranks||[]).map(id=>{
              const rank=gameData?.character_ranks[id];
              if(!rank)return null;
              return <details key={id} className="studio-eidolon-detail">
                <summary>E{rank.rank} · {rank.name} {Number(form.eidolons)>=rank.rank?'✓':''}</summary>
                <p>{rank.desc}</p>
              </details>;
            })}
          </div>
          <div className="studio-drawer-actions"><button className="primary" disabled={busy} onClick={()=>void saveForm()}><Check size={16}/> Save character</button></div></>}
        {modal==='build'&&<><p>Edit the saved build's details, goals and recorded values. Equipment references do not change equipped items or calculated combat stats.</p>
          <div className="studio-form-grid">{field('name','Build name')}{field('status','Build status','select',['in_progress','finished','planned',...(form.status&&!['in_progress','finished','planned'].includes(form.status)?[form.status]:[])])}{field('role','Role / purpose')}{field('light_cone_summary','Light Cone summary')}{field('relic_set_summary','Relic set summary')}{field('planar_set_summary','Planar set summary')}{field('main_stats_summary','Main stat summary','textarea')}{(['sheet_stats','target_stats'] as const).map(key=><div className="studio-form-field wide" key={key}><strong>{key==='sheet_stats'?'Current recorded stats':'Target stats'}</strong><BuildStatEditor label={key==='sheet_stats'?'Current stats':'Target stats'} value={form[key]??'[]'} onChange={value=>setForm(old=>({...old,[key]:value}))}/></div>)}{field('notes','Build notes','textarea')}{['cone',...SLOTS].map(slot=><label className="studio-form-field" key={slot}><span>{slot==='cone'?'Light Cone':SLOT_NAMES[slot]} reference</span><LinkedSelect label={'Build '+slot} value={form['link_'+slot]||''} options={equipmentOptions(slot)} onChange={id=>setForm(old=>({...old,['link_'+slot]:id}))}/></label>)}</div>
          <div className="studio-drawer-actions"><button className="primary" disabled={busy} onClick={()=>void saveForm()}><Check size={16}/> Save build</button></div></>}
        {isEquipment&&<><div className="studio-drawer-mode">
            <button className={editMode==='choose'?'active':''} onClick={()=>{setEditMode('choose');setError('')}}><ArrowLeftRight size={14}/> Swap / equip</button>
            <button className={editMode!=='choose'?'active':''} onClick={()=>editEquipment(current||null)}><Pencil size={14}/> Edit {current?'equipped':'new'} item</button>
          </div>
          {editMode==='choose'?<><p>Choose owned equipment to assign to {character.name}. Items equipped to other characters are locked until unequipped.</p>
            <div className="studio-drawer-list">{available.map(item=>{
              const active=item.equipped_character_id===selected;
              const elsewhere=!!item.equipped_character_id&&!active;
              const label=modal==='cone'?(item as Cone).name:(item as Relic).set_name;
              return <div key={item.id} className={'studio-inventory-row '+(active?'selected':'')}>
                <button disabled={busy||elsewhere} onClick={()=>void assignGear(item)} className="studio-inventory-select"><Gem size={21}/><span><strong>{label}</strong><small>{modal==='cone'?'Lv '+val(item.level)+' · S'+val((item as Cone).superimposition):val((item as Relic).main_stat)+' · +'+val(item.level)}</small></span><span>{active?'Equipped':elsewhere?'In use':'Equip'}</span></button>
                <button className="studio-inventory-edit" title="Edit item stats" onClick={()=>editEquipment(item)}><Pencil size={15}/></button>
              </div>;
            })}{!available.length&&<div className="studio-help">No saved items for this slot. Create one here.</div>}</div>
            <div className="studio-drawer-actions"><button className="primary" onClick={()=>editEquipment(null)}><Plus size={15}/> Create {modal==='cone'?'Light Cone':'relic'}</button>
              {!!current&&<button className="ghost" disabled={busy} onClick={()=>void assignGear(null)}>Unequip current</button>}</div>
          </>:<><p>{editingItem?'Update this inventory item.':'Create a new item and equip it to '+character.name+'.'} All changes are saved to Supabase.</p>
            <div className="studio-form-grid">{modal==='cone'?<>{gameData?<label className="studio-form-field wide"><span>Light Cone (game catalogue)</span><select value={form.game_light_cone_id||'__custom'} onChange={e=>setForm(old=>({...old,game_light_cone_id:e.target.value==='__custom'?'':e.target.value,name:e.target.value==='__custom'?old.name:gameData.light_cones[e.target.value]?.name||old.name}))}><option value="__custom">Other / custom cone</option>{Object.values(gameData.light_cones).sort((a,b)=>a.name.localeCompare(b.name)).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>:null}{(!gameData||!form.game_light_cone_id)&&field('name','Light Cone name')}{field('level','Level (1–80)','number')}{field('ascension','Ascension stage (0–6)','number')}{field('superimposition','Superimposition (1–5)','number')}</>:
              <>
                <label className="studio-form-field wide"><span>{modal==='sphere'||modal==='rope'?'Planar ornament set':'Cavern relic set'} (catalogue ID)</span><select value={form.game_relic_set_id||'__manual'} onChange={e=>{const id=e.target.value==='__manual'?'':e.target.value;setForm(old=>({...old,game_relic_set_id:id,set_name:id?gameData?.relic_sets[id]?.name||old.set_name:old.set_name}));}}>
                  <option value="__manual">Manual entry / unlisted set</option>
                  {form.game_relic_set_id&&!gameData?.relic_sets[form.game_relic_set_id]&&<option value={form.game_relic_set_id}>Saved set #{form.game_relic_set_id} (not in catalogue)</option>}
                  {form.game_relic_set_id&&gameData?.relic_sets[form.game_relic_set_id]&&!relicSetFitsSlot(form.game_relic_set_id,modal)&&<option disabled value={form.game_relic_set_id}>Incorrect slot: {gameData.relic_sets[form.game_relic_set_id].name} — choose a compatible set</option>}
                  {relicSetsForSlot(gameData?.relic_sets||{},modal).map(set=><option value={set.id} key={set.id}>{set.name} · #{set.id}</option>)}
                </select></label>
                {!form.game_relic_set_id&&field('set_name','Set name (unlisted or catalogue unavailable)')}
                {!!form.game_relic_set_id&&gameData?.relic_sets[form.game_relic_set_id]&&!relicSetFitsSlot(form.game_relic_set_id,modal)&&<p className="alert error">This saved set does not match the slot. Choose a compatible set before saving.</p>}
                {!!form.game_relic_set_id&&<small className="studio-help">Saved game set ID: {form.game_relic_set_id}</small>}
                {field('level','Enhancement level (+0 to +15)','number')}
                {field('rarity','Rarity (2–5)','number')}
                <label className="studio-form-field"><span>Main stat</span><select value={form.main_stat||''} onChange={e=>setMainStat(e.target.value)}>
                  {MAIN_STATS[modal as keyof typeof MAIN_STATS].map(stat=><option key={stat} value={stat}>{stat}{PERCENT_STATS.has(stat)?' (%)':''}</option>)}
                </select></label>
                <div className="studio-auto-mainstat"><span>Auto-calculated main stat</span><strong>{mainStatText(Number(form.rarity),Number(form.level),form.main_stat)}</strong><small>Determined by rarity, enhancement level and main stat — no manual entry.</small></div>
                <div className="studio-editor-substats"><h4>Substats (up to 4)</h4><p>Choose each stat and enter its final value. Duplicate stats and the main stat are excluded.</p>{editorSubstats()}</div>
              </>}</div>
            <div className="studio-drawer-actions"><button className="primary" disabled={busy} onClick={()=>void saveForm()}><Check size={16}/> Save {modal==='cone'?'Light Cone':'relic'}</button><button className="ghost" onClick={()=>{setEditMode('choose');setError('')}}>Back to inventory</button></div>
          </>}
        </>}
      </div>
    </div>}
  </section>;
}
