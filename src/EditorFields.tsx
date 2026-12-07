import {SUBSTAT_OPTIONS,PERCENT_STATS,readSubstats,normalizeStat} from './relicRules';
import {isStatTrace,unlockedTraceIds,propertyEffects,type TraceTreeNode} from './hsrEffects';
import type {GameCharacter,GameData} from './hsrStats';

export type SelectOption={id:string;name:string};
export function LinkedSelect({value,options,onChange,placeholder='Not linked',label}:{value:string;options:readonly SelectOption[];onChange:(value:string)=>void;placeholder?:string;label:string}){
 return <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
  <option value="">{placeholder}</option>
  {value&&!options.some(o=>o.id===value)&&<option value={value}>Unavailable saved reference ({value})</option>}
  {options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
 </select>;
}
export function parseEditorObject(raw:string):Record<string,unknown>|null{
 try{const parsed=JSON.parse(raw||'{}');return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;}catch{return null;}
}
export function TraceEditor({character,skills,trees,value,onChange,ascension}:{character:GameCharacter|undefined;skills:GameData['character_skills'];trees:Record<string,TraceTreeNode>;value:string;onChange:(value:string)=>void;ascension:number|null}){
 const recorded=parseEditorObject(value);
 const write=(id:string,next:unknown)=>{if(!recorded)return;const copy={...recorded};if(next===0)delete copy[id];else copy[id]=next;onChange(JSON.stringify(copy,null,2));};
 const unlocked=unlockedTraceIds(recorded);
 const nodes=(character?.skill_trees??[]).map(id=>trees[id]).filter((n):n is TraceTreeNode=>!!n&&(isStatTrace(n)||!!n.desc));
 return <div className="data-field">
  {!character&&<p>Choose a catalogue character to edit their abilities and traces.</p>}
  {!recorded&&<p className="studio-warning">Saved trace data is not a valid object. Existing data is preserved; trace controls are unavailable.</p>}
  {character&&recorded&&<>
   <strong>Ability levels</strong>
   {(character.skills??[]).map(id=>{const skill=skills[id];if(!skill?.params?.length||(['1501','1502','1503','1505','1506','1511','1513','8009','8010'].includes(character.id)&&id===character.id+'29'))return null;const level=Number(recorded[id]??0);return <label key={id}><span>{skill.name} ({skill.type_text||'Ability'})</span><select value={Number.isInteger(level)&&level>=1&&level<=skill.params.length?level:0} onChange={e=>write(id,Number(e.target.value))}><option value={0}>Not recorded</option>{skill.params.map((_,i)=><option key={i} value={i+1}>Lv {i+1}</option>)}</select></label>;})}
   <strong>Unlocked traces</strong>
   {nodes.map(n=>{const promotion=n.levels?.[0]?.promotion??0;const checked=unlocked.has(n.id);const eligible=ascension!==null&&ascension>=promotion;return <label key={n.id}><input type="checkbox" checked={checked} disabled={!eligible&&!checked} onChange={e=>write(n.id,e.target.checked)}/>{n.name||propertyEffects(n.levels?.[0]?.properties,'Trace').map(p=>p.stat+' +'+p.value).join(' · ')||n.id} (A{promotion}){n.desc&&<small>{n.desc}</small>}</label>;})}
  </>}
 </div>;
}
export function SubstatEditor({value,onChange,main}:{value:string;onChange:(value:string)=>void;main:string}){
 let raw:unknown;try{raw=JSON.parse(value||'[]');}catch{raw=null;}
 const parsed=Array.isArray(raw)?raw:null;
 const subs=parsed?readSubstats(parsed):[];
 // Keep legacy formats and unknown entries intact unless the user edits a row.
 const change=(i:number,stat:string,amount:string)=>{if(!parsed)return;const next=[...parsed];while(next.length<=i)next.push({stat:'',value:''});next[i]={...(next[i]&&typeof next[i]==='object'?next[i]:{}),stat,value:amount===''?'':Number(amount)};onChange(JSON.stringify(next.filter(x=>x?.stat),null,2));};
 return <div className="data-field">
  {!parsed&&<p className="studio-warning">Invalid saved substat data. Existing data is preserved; substat controls are unavailable.</p>}
  {parsed&&Array.from({length:Math.max(4,parsed.length)},(_,i)=>{const original=parsed[i],stat=String(original?.stat??subs[i]?.stat??''),amount=original?.value??subs[i]?.value??'';return <div className="tool-row" key={i}><label>Substat {i+1}<select value={stat} onChange={e=>change(i,e.target.value,'')}><option value="">Not set</option>{stat&&!SUBSTAT_OPTIONS.includes(stat as typeof SUBSTAT_OPTIONS[number])&&<option>{stat}</option>}{SUBSTAT_OPTIONS.filter(x=>x===stat||(x!==normalizeStat(main)&&!parsed.some((v,j)=>j!==i&&normalizeStat(v?.stat)===x))).map(x=><option key={x}>{x}</option>)}</select></label><label>Final value {PERCENT_STATS.has(stat)?'(%)':''}<input type="number" min="0" step="any" disabled={!stat} value={amount} onChange={e=>change(i,stat,e.target.value)}/></label></div>;})}
 </div>;
}

const BUILD_STATS=['HP','ATK','DEF','SPD','CRIT Rate','CRIT DMG','Effect Hit Rate','Effect RES','Break Effect','Outgoing Healing Boost','Energy Regeneration Rate','Physical DMG','Fire DMG','Ice DMG','Lightning DMG','Wind DMG','Quantum DMG','Imaginary DMG','Elation'];
export function BuildStatEditor({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}){
 let rows:unknown;try{rows=JSON.parse(value||'[]');}catch{rows=null;}
 if(!Array.isArray(rows))return <p>Existing recorded values are preserved; this format is not editable here.</p>;
 const records=rows;
 const write=(next:unknown[])=>onChange(JSON.stringify(next,null,2));
 return <div className="data-field">
 {records.map((raw,i)=>{
   const row=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:null;
   const stat=String(row?.stat??row?.name??row?.label??'');
   const amount=String(row?.value??row?.amount??(row?'':raw??''));
   const patch=(data:Record<string,unknown>)=>write(records.map((r,j)=>i===j?{...(row??{}),...data}:r));
   return <div className="tool-row" key={i}>
    <select aria-label={label+' stat '+(i+1)} value={stat} onChange={e=>patch({stat:e.target.value})}><option value="">Choose stat</option>{stat&&!BUILD_STATS.includes(stat)&&<option value={stat}>{stat} (saved)</option>}{BUILD_STATS.filter(x=>x===stat||!records.some((r,j)=>j!==i&&r&&typeof r==='object'&&String(r.stat??r.name??r.label)===x)).map(x=><option key={x}>{x}</option>)}</select>
    <input aria-label={label+' value '+(i+1)} type="text" inputMode="decimal" value={amount} onChange={e=>patch({value:e.target.value})}/>
    <button type="button" onClick={()=>write(records.filter((_,j)=>j!==i))}>Remove</button>
   </div>;
 })}
 <button type="button" disabled={records.length>=30} onClick={()=>write([...records,{stat:'',value:''}])}>Add stat</button>
 <small>Enter the recorded value or target, including % where applicable. These are reference notes, not calculated combat modifiers.</small>
 </div>;
}
