// PATHBOUND / HSR relic validation and transparent relic-only stat contributions.
// These calculations are NOT a complete character sheet: they exclude character
// base stats, Light Cone base stats, traces and set bonuses.
export type RelicSlot = 'head'|'hands'|'body'|'feet'|'sphere'|'rope';
export type StatId = 'HP'|'ATK'|'DEF'|'HP%'|'ATK%'|'DEF%'|'SPD'|'CRIT Rate'|'CRIT DMG'|'Effect Hit Rate'|'Effect RES'|'Break Effect'|'Outgoing Healing Boost'|'Energy Regeneration Rate'|'Physical DMG'|'Fire DMG'|'Ice DMG'|'Lightning DMG'|'Wind DMG'|'Quantum DMG'|'Imaginary DMG';
export type Substat = {stat:string;value:number};
export type RelicLike = {slot:string;main_stat?:string|null;main_stat_value?:number|null;substats?:unknown};
export const PERCENT_STATS = new Set<string>(['HP%','ATK%','DEF%','CRIT Rate','CRIT DMG','Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation']);
export const SUBSTAT_OPTIONS: StatId[]=['HP','HP%','ATK','ATK%','DEF','DEF%','SPD','CRIT Rate','CRIT DMG','Effect Hit Rate','Effect RES','Break Effect'];
export const MAIN_STATS:Record<RelicSlot, StatId[]>={
  head:['HP'],
  hands:['ATK'],
  body:['HP%','ATK%','DEF%','CRIT Rate','CRIT DMG','Outgoing Healing Boost','Effect Hit Rate'],
  feet:['HP%','ATK%','DEF%','SPD'],
  sphere:['HP%','ATK%','DEF%','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG'],
  rope:['HP%','ATK%','DEF%','Break Effect','Energy Regeneration Rate']
};
const ALIASES:Record<string,string>={
  'hp flat':'HP','flat hp':'HP','hp':'HP','hp percent':'HP%','hp%':'HP%',
  'attack':'ATK','atk':'ATK','flat atk':'ATK','atk%':'ATK%','attack%':'ATK%',
  'defense':'DEF','def':'DEF','def%':'DEF%','spd':'SPD','speed':'SPD',
  'crit rate':'CRIT Rate','crit rate%':'CRIT Rate','crit dmg':'CRIT DMG','crit dmg%':'CRIT DMG',
  'effect hit':'Effect Hit Rate','effect hit rate':'Effect Hit Rate','effect hit%':'Effect Hit Rate',
  'effect res':'Effect RES','effect res%':'Effect RES','break effect':'Break Effect','break effect%':'Break Effect'
};
export const normalizeStat=(s:unknown):string=>{
  const raw=String(s??'').trim();
  return ALIASES[raw.toLowerCase()]??raw;
};
export function readSubstats(value:unknown):Substat[]{
  if(!Array.isArray(value))return [];
  return value.slice(0,4).map(v=>{
    if(typeof v!=='object'||v===null)return {stat:'',value:NaN};
    const row=v as Record<string,unknown>;
    const stat=normalizeStat(row.stat??row.name??row.label);
    const num=Number(row.value??row.amount);
    return {stat,value:num};
  });
}
export function validateRelic(slot:RelicSlot,main:string,substats:Substat[]){
  if(!MAIN_STATS[slot].includes(main as StatId))throw Error(main+' is not a valid main stat for '+slot+'.');
  if(substats.length>4)throw Error('A relic can have at most four substats.');
  const used=new Set<string>();
  for(const sub of substats){
    if(!SUBSTAT_OPTIONS.includes(sub.stat as StatId))throw Error('Choose a valid substat.');
    if(sub.stat===main)throw Error('A relic cannot repeat its main stat as a substat.');
    if(used.has(sub.stat))throw Error('A relic cannot have duplicate substats.');
    if(!Number.isFinite(sub.value)||sub.value<0)throw Error('Each substat needs a nonnegative numeric final value.');
    used.add(sub.stat);
  }
}
export function relicContributions(items:RelicLike[]):{stat:string;value:number}[]{
  const total=new Map<string,number>();
  for(const relic of items){
    const main=normalizeStat(relic.main_stat);
    const amount=Number(relic.main_stat_value);
    if(main&&Number.isFinite(amount)&&relic.main_stat_value!=null)total.set(main,(total.get(main)||0)+amount);
    for(const sub of readSubstats(relic.substats)){
      if(sub.stat&&Number.isFinite(sub.value))total.set(sub.stat,(total.get(sub.stat)||0)+sub.value);
    }
  }
  return Array.from(total.entries()).map(([stat,value])=>({stat,value:Math.round(value*10000)/10000}));
}
export function formatStat(stat:string,value:number){
  const digits=stat==='SPD'?1:PERCENT_STATS.has(stat)?1:0;
  return new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value)+(PERCENT_STATS.has(stat)?'%':'');
}

/** Resolve legacy names only when unique; explicit stable IDs take precedence. */
export type RelicSetIdentity={id:string;name:string};
export type RelicSetReference={set_name?:string|null;game_relic_set_id?:string|null;source_metadata?:unknown};
const setKey=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
export function resolveRelicSet(ref:RelicSetReference,catalogue:Record<string,RelicSetIdentity>):RelicSetIdentity|null{
  const id=readRelicSetId(ref);
  if(id)return catalogue[id]??null;
  const name=ref.set_name?.trim();
  if(!name)return null;
  const matches=Object.values(catalogue).filter(x=>setKey(x.name)===setKey(name));
  return matches.length===1?matches[0]:null;
}
export function resolveEquippedSets(relics:readonly RelicSetReference[],catalogue:Record<string,RelicSetIdentity>):{ids:string[];warnings:string[]}{
  const ids:string[]=[],warnings:string[]=[];
  for(const relic of relics){
    const set=resolveRelicSet(relic,catalogue);
    if(set)ids.push(set.id);
    else warnings.push('Unresolved relic set: '+(readRelicSetId(relic)||relic.set_name||'(missing name)')+'; set bonus excluded.');
  }
  return {ids,warnings:[...new Set(warnings)]};
}

export function readRelicSetId(ref:RelicSetReference):string|null{
  if(typeof ref.game_relic_set_id==='string'&&ref.game_relic_set_id)return ref.game_relic_set_id;
  const meta=ref.source_metadata;
  if(!meta||typeof meta!=='object'||Array.isArray(meta))return null;
  const id=(meta as Record<string,unknown>).game_relic_set_id;
  return typeof id==='string'&&id?id:null;
}
/** Preserve unrelated metadata. Null deliberately removes a stale identity. */
export function relicSetMetadata(existing:unknown,id:string|null):Record<string,unknown>{
  const meta=existing&&typeof existing==='object'&&!Array.isArray(existing)?{...existing as Record<string,unknown>}:{};
  if(id)meta.game_relic_set_id=id;else delete meta.game_relic_set_id;
  return meta;
}

/** Pinned StarRailRes set ID families: 1xx = cavern, 3xx = planar.
 * Unknown future families fail closed in the catalogue selector. */
export function relicSetFitsSlot(id:string,slot:string):boolean{
  if(['head','hands','body','feet'].includes(slot))return /^1\d{2}$/.test(id);
  if(['sphere','rope'].includes(slot))return /^3\d{2}$/.test(id);
  return false;
}
export function relicSetsForSlot<T extends RelicSetIdentity>(catalogue:Record<string,T>,slot:string):T[]{
  return Object.values(catalogue).filter(set=>relicSetFitsSlot(set.id,slot)).sort((a,b)=>a.name.localeCompare(b.name));
}
