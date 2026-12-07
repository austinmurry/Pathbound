import {useState} from 'react';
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
 const [advanced,setAdvanced]=useState(false);
 const recorded=parseEditorObject(value);
 const write=(id:string,next:unknown)=>{if(!recorded)return;const copy={...recorded};if(next===0)delete copy[id];else copy[id]=next;onChange(JSON.stringify(copy,null,2));};
 const unlocked=unlockedTraceIds(recorded);
 const nodes=(character?.skill_trees??[]).map(id=>trees[id]).filter((n):n is TraceTreeNode=>!!n&&(isStatTrace(n)||!!n.desc));
 return <div className="data-field">
  {!character&&<p>Choose a catalogue character to edit their abilities and traces.</p>}
  {!recorded&&<p className="studio-warning">Saved trace data is not a valid object. Correct it in advanced data before using these controls.</p>}
  {character&&recorded&&<>
   <strong>Ability levels</strong>
   {(character.skills??[]).map(id=>{const skill=skills[id];if(!skill?.params?.length)return null;const level=Number(recorded[id]??0);return <label key={id}><span>{skill.name} ({skill.type_text||'Ability'})</span><select value={Number.isInteger(level)&&level>=1&&level<=skill.params.length?level:0} onChange={e=>write(id,Number(e.target.value))}><option value={0}>Not recorded</option>{skill.params.map((_,i)=><option key={i} value={i+1}>Lv {i+1}</option>)}</select></label>;})}
   <strong>Unlocked traces</strong>
   {nodes.map(n=>{const promotion=n.levels?.[0]?.promotion??0;const checked=unlocked.has(n.id);const eligible=ascension!==null&&ascension>=promotion;return <label key={n.id}><input type="checkbox" checked={checked} disabled={!eligible&&!checked} onChange={e=>write(n.id,e.target.checked)}/>{n.name||propertyEffects(n.levels?.[0]?.properties,'Trace').map(p=>p.stat+' +'+p.value).join(' · ')||n.id} (A{promotion}){n.desc&&<small>{n.desc}</small>}</label>;})}
  </>}
  <button type="button" className="ghost" onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide':'Show'} advanced trace data</button>
  {advanced&&<textarea aria-label="Advanced trace data" rows={5} value={value} onChange={e=>onChange(e.target.value)}/>}
 </div>;
}
export function SubstatEditor({value,onChange,main}:{value:string;onChange:(value:string)=>void;main:string}){
 const [advanced,setAdvanced]=useState(false);
 let raw:unknown;try{raw=JSON.parse(value||'[]');}catch{raw=null;}
 const parsed=Array.isArray(raw)?raw:null;
 const subs=parsed?readSubstats(parsed):[];
 // Keep legacy formats and unknown entries intact unless the user edits a row.
 const change=(i:number,stat:string,amount:string)=>{if(!parsed)return;const next=[...parsed];while(next.length<=i)next.push({stat:'',value:''});next[i]={...(next[i]&&typeof next[i]==='object'?next[i]:{}),stat,value:amount===''?'':Number(amount)};onChange(JSON.stringify(next.filter(x=>x?.stat),null,2));};
 return <div className="data-field">
  {!parsed&&<p className="studio-warning">Invalid saved substat data. Use advanced data to repair it.</p>}
  {parsed&&Array.from({length:Math.max(4,parsed.length)},(_,i)=>{const original=parsed[i],stat=String(original?.stat??subs[i]?.stat??''),amount=original?.value??subs[i]?.value??'';return <div className="tool-row" key={i}><label>Substat {i+1}<select value={stat} onChange={e=>change(i,e.target.value,'')}><option value="">Not set</option>{stat&&!SUBSTAT_OPTIONS.includes(stat as typeof SUBSTAT_OPTIONS[number])&&<option>{stat}</option>}{SUBSTAT_OPTIONS.filter(x=>x===stat||(x!==normalizeStat(main)&&!parsed.some((v,j)=>j!==i&&normalizeStat(v?.stat)===x))).map(x=><option key={x}>{x}</option>)}</select></label><label>Final value {PERCENT_STATS.has(stat)?'(%)':''}<input type="number" min="0" step="any" disabled={!stat} value={amount} onChange={e=>change(i,stat,e.target.value)}/></label></div>;})}
  <button type="button" className="ghost" onClick={()=>setAdvanced(v=>!v)}>{advanced?'Hide':'Show'} advanced substat data</button>
  {advanced&&<textarea aria-label="Advanced substat data" rows={4} value={value} onChange={e=>onChange(e.target.value)}/>}
 </div>;
}
