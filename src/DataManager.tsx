import {relicSetMetadata,readRelicSetId} from './relicRules';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { supabase } from './supabase';

type TableName = 'characters'|'light_cones'|'relics'|'character_builds'|'teams'|'roadmap_tasks';
type Item = Record<string, any>;
type Field = { key: string; label: string; kind?: 'number'|'select'|'textarea'|'json'|'character'|'members'; options?: string[]; required?: boolean };
type Definition = { title:string; singular:string; table:TableName; fields:Field[]; summary:(item:Item)=>string };

const paths = ['Destruction','Hunt','Erudition','Harmony','Nihility','Preservation','Abundance','Remembrance','Elation'];
const elements = ['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'];
const statuses = ['in_progress','finished','planned'];
const statFields = [{key:'notes',label:'Notes',kind:'textarea'}] satisfies Field[];
const definitions: Record<TableName,Definition> = {
  characters: {
    title:'Characters',singular:'Character',table:'characters',
    fields:[
      {key:'name',label:'Character name',required:true},
      {key:'level',label:'Level (1–80)',kind:'number'},
      {key:'eidolons',label:'Eidolons (0–6)',kind:'number'},
      {key:'path',label:'Path',kind:'select',options:paths},
      {key:'element',label:'Element',kind:'select',options:elements},
      {key:'trace_levels',label:'Trace levels (JSON object)',kind:'json'},
      {key:'progress',label:'Progress details (JSON object)',kind:'json'},
      ...statFields,
    ],summary:i=>[i.path,i.element,i.level!=null?'Lv. '+i.level:'',i.eidolons!=null?'E'+i.eidolons:''].filter(Boolean).join(' · ')
  },
  light_cones: {
    title:'Light Cone Inventory',singular:'Light Cone',table:'light_cones',
    fields:[
      {key:'name',label:'Light Cone name',required:true},
      {key:'level',label:'Level (1–80)',kind:'number'},
      {key:'superimposition',label:'Superimposition (1–5)',kind:'number'},
      {key:'equipped_character_id',label:'Equipped by',kind:'character'},
      ...statFields
    ],summary:i=>[i.level!=null?'Lv. '+i.level:'',i.superimposition!=null?'S'+i.superimposition:''].filter(Boolean).join(' · ')
  },
  relics: {
    title:'Relic Inventory',singular:'Relic',table:'relics',
    fields:[
      {key:'set_name',label:'Relic set',required:true},
      {key:'slot',label:'Slot',kind:'select',options:['head','hands','body','feet','sphere','rope'],required:true},
      {key:'rarity',label:'Rarity (2–5)',kind:'number'},
      {key:'level',label:'Upgrade level (0–15)',kind:'number'},
      {key:'main_stat',label:'Main stat'},
      {key:'main_stat_value',label:'Main stat value',kind:'number'},
      {key:'substats',label:'Substats (JSON array)',kind:'json'},
      {key:'equipped_character_id',label:'Equipped by',kind:'character'},
      ...statFields
    ],summary:i=>[i.slot,i.level!=null?'+'+i.level:'',i.main_stat].filter(Boolean).join(' · ')
  },
  character_builds: {
    title:'My Builds',singular:'Build',table:'character_builds',
    fields:[
      {key:'name',label:'Build name',required:true},
      {key:'character_id',label:'Character',kind:'character'},
      {key:'status',label:'Status',kind:'select',options:statuses},
      {key:'role',label:'Role / purpose'},
      {key:'light_cone_summary',label:'Light Cone summary'},
      {key:'relic_set_summary',label:'Relic set summary'},
      {key:'planar_set_summary',label:'Planar set summary'},
      {key:'main_stats_summary',label:'Main stats summary',kind:'textarea'},
      {key:'sheet_stats',label:'Current stats (JSON array)',kind:'json'},
      {key:'target_stats',label:'Target stats (JSON array)',kind:'json'},
      ...statFields
    ],summary:i=>[i.status,i.role,i.light_cone_summary].filter(Boolean).join(' · ')
  },
  teams: {
    title:'Teams',singular:'Team',table:'teams',
    fields:[
      {key:'name',label:'Team name',required:true},
      {key:'status',label:'Status',kind:'select',options:statuses},
      {key:'status_label',label:'Status label'},
      {key:'description',label:'Description',kind:'textarea'},
      {key:'members',label:'Team members (one name per line)',kind:'members'},
      {key:'configuration',label:'Additional team configuration (JSON object)',kind:'json'},
      ...statFields
    ],summary:i=>[i.status,Array.isArray(i.members)?i.members.map((m:unknown)=>typeof m==='string'?m:typeof m==='object'&&m?String((m as Item).name||''):'').filter(Boolean).join(' · '):''].filter(Boolean).join(' | ')
  },
  roadmap_tasks: {
    title:'Roadmap',singular:'Task',table:'roadmap_tasks',
    fields:[
      {key:'title',label:'Task title',required:true},
      {key:'description',label:'Description',kind:'textarea'},
      {key:'status',label:'Status',kind:'select',options:['todo','in_progress','done']},
      {key:'sort_order',label:'Sort order',kind:'number'}
    ],summary:i=>[i.status,i.description].filter(Boolean).join(' · ')
  }
};

function newValue(table:TableName): Item {
  if(table==='teams') return {name:'',members:[],configuration:{},status:'in_progress'};
  if(table==='relics') return {set_name:'',slot:'head',substats:[]};
  if(table==='character_builds') return {name:'',status:'in_progress',sheet_stats:[],target_stats:[]};
  if(table==='roadmap_tasks') return {title:'',status:'todo',sort_order:0};
  if(table==='characters') return {name:'',trace_levels:{},progress:{}};
  return {name:''};
}

function makeEditable(input:Item, fields:Field[]):Item {
  const edit:Item={};
  for(const f of fields) {
    const v=input[f.key];
    edit[f.key]=f.kind==='json'?JSON.stringify(v??(f.key==='substats'||f.key==='sheet_stats'||f.key==='target_stats'?[]:{}),null,2)
      :f.kind==='members'?(Array.isArray(v)?v.map((m:unknown)=>typeof m==='string'?m:typeof m==='object'&&m?String((m as Item).name||''):'').join('\n'):'')
      :v??'';
  }
  return edit;
}

export default function DataManager({accountId,userId,table}:{accountId:string;userId:string;table:TableName}) {
  const config=definitions[table];
  const [rows,setRows]=useState<Item[]>([]);
  const [characters,setCharacters]=useState<Item[]>([]);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [editing,setEditing]=useState<Item|null>(null);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [filter,setFilter]=useState('');

  const reload=useCallback(async()=>{
    if(!supabase)return;
    setLoading(true);setError('');
    const client=supabase;
    const [result,owned]=await Promise.all([
      client.from(table).select('*').eq('game_account_id',accountId).eq('user_id',userId).order('created_at',{ascending:false}),
      client.from('characters').select('id,name').eq('game_account_id',accountId).eq('user_id',userId).order('name')
    ]);
    if(result.error)setError(result.error.message);
    else setRows(result.data??[]);
    if(!owned.error)setCharacters(owned.data??[]);
    setLoading(false);
  },[accountId,userId,table]);

  useEffect(()=>{setEditing(null);setEditingId(null);setFilter('');void reload();},[reload]);
  const visible=useMemo(()=>rows.filter(i=>JSON.stringify(i).toLowerCase().includes(filter.toLowerCase())),[rows,filter]);

  const openNew=()=>{setError('');setEditingId(null);setEditing(makeEditable(newValue(table),config.fields));};
  const openEdit=(row:Item)=>{setError('');setEditingId(row.id);setEditing(makeEditable(row,config.fields));};

  const save=async()=>{
    if(!supabase||!editing||busy)return;
    setError('');setMessage('');
    const payload:Item={user_id:userId,game_account_id:accountId};
    for(const field of config.fields){
      const value=editing[field.key];
      if(field.required && !String(value??'').trim()){setError(field.label+' is required.');return;}
      if(field.kind==='json'){
        try {
          const parsed=JSON.parse(value || (field.key==='substats'||field.key==='sheet_stats'||field.key==='target_stats'?'[]':'{}'));
          const needsArray=['substats','sheet_stats','target_stats'].includes(field.key);
          if(needsArray?!Array.isArray(parsed):(!parsed||typeof parsed!=='object'||Array.isArray(parsed))){
            setError(field.label+' must be a JSON '+(needsArray?'array':'object')+'.');return;
          }
          payload[field.key]=parsed;
        }catch {setError(field.label+' must contain valid JSON.');return;}
      }else if(field.kind==='members'){
        payload[field.key]=String(value??'').split('\n').map(x=>x.trim()).filter(Boolean);
      }else if(field.kind==='number'){
        payload[field.key]=value===''||value==null?null:Number(value);
        if(payload[field.key]!==null&&!Number.isFinite(payload[field.key])){setError(field.label+' must be a number.');return;}
      }else {
        payload[field.key]=String(value??'').trim()||null;
      }
    }
    if(table==='relics'){
      const previous=rows.find(r=>r.id===editingId);
      // This generic text editor has no pinned catalogue. Preserve the ID only
      // when the name is unchanged; a changed name is resolved by Build Studio.
      const id=previous&&previous.set_name===payload.set_name?readRelicSetId(previous):null;
      payload.source_metadata=relicSetMetadata(previous?.source_metadata,id);
    }
    setBusy(true);
    const client=supabase;
    const query=editingId
      ?client.from(table).update(payload).eq('id',editingId).eq('game_account_id',accountId).eq('user_id',userId)
      :client.from(table).insert(payload);
    const {error:requestError}=await query.select('id');
    if(requestError)setError(requestError.message);
    else {setEditing(null);setEditingId(null);setMessage(config.singular+' saved to Supabase.');await reload();}
    setBusy(false);
  };

  const remove=async(row:Item)=>{
    if(!supabase||busy||!window.confirm('Permanently delete '+(row.name||row.title||row.set_name)+'?'))return;
    setBusy(true);setError('');
    const {error:requestError}=await supabase.from(table).delete().eq('id',row.id).eq('game_account_id',accountId).eq('user_id',userId);
    if(requestError)setError(requestError.message);
    else{setMessage(config.singular+' deleted.');await reload();}
    setBusy(false);
  };
  const duplicateTeam=async(row:Item)=>{
    if(!supabase||busy||table!=='teams')return;
    setBusy(true);setError('');
    const {error:requestError}=await supabase.from('teams').insert({
      user_id:userId,game_account_id:accountId,name:row.name+' (copy)',status:row.status,
      status_label:row.status_label,description:row.description,members:row.members,
      configuration:row.configuration,notes:row.notes
    });
    if(requestError)setError(requestError.message);
    else{setMessage('Team composition copied. No physical relics were duplicated.');await reload();}
    setBusy(false);
  };

  return <section>
    <div className="section-title"><div><h2>{config.title}</h2>
      <p>Stored in your private Supabase game account. Changes sync across devices.</p></div>
      <div className="tool-row"><button className="ghost" disabled={busy} onClick={()=>void reload()}><RefreshCw size={15}/> Refresh</button>
        <button className="primary" disabled={busy} onClick={openNew}><Plus size={16}/> Add {config.singular}</button></div>
    </div>
    {error&&<div className="alert error" role="alert">{error}<button className="ghost" onClick={()=>setError('')}>Dismiss</button></div>}
    {message&&<div className="notice" role="status"><Check size={15}/>{message}<button onClick={()=>setMessage('')} aria-label="Dismiss"><X size={14}/></button></div>}
    {editing&&<div className="panel data-form">
      <div className="section-title"><h3>{editingId?'Edit':'Add'} {config.singular}</h3><button className="ghost" disabled={busy} onClick={()=>setEditing(null)}><X size={16}/> Cancel</button></div>
      <div className="field-grid">{config.fields.map(field=><label key={field.key} className={'data-field '+(field.kind==='textarea'||field.kind==='json'||field.kind==='members'?'wide':'')}>
        <span>{field.label}{field.required?' *':''}</span>
        {field.kind==='select'?<select value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}>
          {!field.required&&<option value="">Not specified</option>}
          {field.options?.map(option=><option key={option} value={option}>{option.replace(/_/g,' ')}</option>)}
        </select>:field.kind==='character'?<select value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}>
          <option value="">Not equipped / linked</option>{characters.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>:field.kind==='textarea'||field.kind==='json'||field.kind==='members'?<textarea rows={field.kind==='json'?4:3} value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}/>:
        <input type={field.kind==='number'?'number':'text'} value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}/>}
      </label>)}</div>
      <div className="tool-row"><button className="primary" disabled={busy} onClick={()=>void save()}><Check size={16}/>{busy?'Saving…':'Save to cloud'}</button></div>
    </div>}
    {rows.length>0&&<div className="search-row"><label htmlFor="library-search">Filter {config.title.toLowerCase()}</label>
      <input id="library-search" type="search" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search your saved entries…"/></div>}
    {loading?<div className="empty">Loading {config.title.toLowerCase()}…</div>:
      rows.length===0?<div className="empty"><h3>No {config.title.toLowerCase()} yet</h3>
        <p>Your original HTML dashboard data will be privately imported in Phase 4. You do not need to reenter it manually.</p></div>:
      visible.length===0?<div className="empty">No entries match your filter.</div>:
      <div className="account-grid">{visible.map(row=><article className="panel" key={row.id}>
        <div className="panel-top"><h3>{row.name||row.title||row.set_name}</h3>
          <span className="status">{row.status?.replace(/_/g,' ')||config.singular}</span></div>
        <p>{config.summary(row)||'Details not yet specified'}</p>
        {row.notes&&<p>{row.notes}</p>}
        <div className="tool-row"><button className="ghost" disabled={busy} onClick={()=>openEdit(row)}><Pencil size={15}/> Edit</button>
          {table==='teams'&&<button className="ghost" disabled={busy} onClick={()=>void duplicateTeam(row)}><Copy size={15}/> Duplicate</button>}
          <button className="ghost" disabled={busy} onClick={()=>void remove(row)}><Trash2 size={15}/> Delete</button></div>
      </article>)}</div>}
  </section>;
}
