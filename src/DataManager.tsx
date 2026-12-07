import {relicSetMetadata,readRelicSetId,relicSetsForSlot,MAIN_STATS,validateRelic,readSubstats,normalizeStat,type RelicSlot} from './relicRules';
import {GAME_DATA_ROOT,effectiveAscension,legalAscension,type GameCharacter,type GameCone,type GameSet,type GameData} from './hsrStats';
import {LinkedSelect,TraceEditor,SubstatEditor,BuildStatEditor,parseEditorObject} from './EditorFields';
import {mainStatValue} from './relicMainStats';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { supabase } from './supabase';

const canonical=(x:unknown)=>String(x??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const alias=(x:unknown)=>canonical(x)==='aha'?'aeonaha':canonical(x);
const displayCharacter=(c:GameCharacter)=>c.name.includes('{')?'Trailblazer ('+c.path+' · '+c.element+') ['+c.id+']':c.name;
type Catalogue={characters:Record<string,GameCharacter>;light_cones:Record<string,GameCone>;relic_sets:Record<string,GameSet>;character_skills:GameData['character_skills'];character_skill_trees:GameData['character_skill_trees']};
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
      {key:'trace_levels',label:'Character abilities and traces',kind:'json'},
      {key:'progress',label:'Progress details',kind:'json'},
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
      {key:'substats',label:'Relic substats',kind:'json'},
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
      {key:'sheet_stats',label:'Current stats',kind:'json'},
      {key:'target_stats',label:'Target stats',kind:'json'},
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
      {key:'members',label:'Team members (owned roster)',kind:'members'},
      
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
      :f.kind==='members'?(Array.isArray(v)?v.map((m:unknown)=>typeof m==='string'?{name:m}:m&&typeof m==='object'?{...(m as Item)}:{name:''}):[])
      :v??'';
  }
  return edit;
}

export default function DataManager({accountId,userId,table}:{accountId:string;userId:string;table:TableName}) {
  const config=definitions[table];
  const [rows,setRows]=useState<Item[]>([]);
  const [characters,setCharacters]=useState<Item[]>([]);
  const [references,setReferences]=useState<Record<string,Item[]>>({});
  const [catalogue,setCatalogue]=useState<Catalogue|null>(null);
  const [catalogueError,setCatalogueError]=useState('');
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
      client.from('characters').select('id,name,source_metadata,path,element').eq('game_account_id',accountId).eq('user_id',userId).order('name')
    ]);
    if(result.error)setError(result.error.message);
    else setRows(result.data??[]);
    if(!owned.error)setCharacters(owned.data??[]);
    setLoading(false);
  },[accountId,userId,table]);

  useEffect(()=>{setEditing(null);setEditingId(null);setFilter('');void reload();},[reload]);
  useEffect(()=>{
    let cancelled=false;
    if(!['characters','light_cones','relics','teams','character_builds'].includes(table))return;
    Promise.all(['characters','light_cones','relic_sets','character_skills','character_skill_trees'].map(async key=>{
      const response=await fetch(GAME_DATA_ROOT+key+'.json');
      if(!response.ok)throw Error('Catalogue unavailable');
      const data=await response.json();if(!data||typeof data!=='object'||Array.isArray(data)||!Object.keys(data).length)throw Error('Invalid catalogue');
      return data;
    })).then(([characters,light_cones,relic_sets,character_skills,character_skill_trees])=>{if(!cancelled){setCatalogue({characters,light_cones,relic_sets,character_skills,character_skill_trees});setCatalogueError('');}}).catch(()=>{if(!cancelled)setCatalogueError('Game catalogue unavailable. Existing saved records remain editable.');});
    return ()=>{cancelled=true;};
  },[table]);
  useEffect(()=>{
    if(!supabase||!['character_builds','roadmap_tasks'].includes(table))return;
    let cancelled=false;const client=supabase;
    const tables=table==='character_builds'?['light_cones','relics']:['teams','character_builds'];
    Promise.all(tables.map(async t=>{const r=await client.from(t).select('*').eq('user_id',userId).eq('game_account_id',accountId);if(r.error)throw Error(r.error.message);return [t,r.data??[]] as const;})).then(results=>{if(!cancelled)setReferences(Object.fromEntries(results));}).catch(e=>{if(!cancelled)setError('Unable to load linked records: '+e.message);});
    return ()=>{cancelled=true;};
  },[table,userId,accountId,rows]);
  const findOwned=(m:Item)=>{
    if(m.id)return characters.find(c=>c.id===m.id);
    const matches=characters.filter(c=>alias(c.name)===alias(m.name));
    return matches.length===1?matches[0]:undefined;
  };
  const catalogMatch=(name:string)=>{
    const matches=Object.values(catalogue?.characters??{}).filter(c=>alias(c.name)===alias(name)||displayCharacter(c)===name);
    return matches.length===1?matches[0]:undefined;
  };
  const addMissing=async(index:number,gameId:string)=>{
    if(!supabase||!editing||busy||!catalogue?.characters[gameId])return;
    const c=catalogue.characters[gameId];
    const existing=characters.find(x=>String(x.source_metadata?.game_character_id??'')===gameId)||findOwned({name:displayCharacter(c)});
    const link=(row:Item)=>setEditing(prev=>prev?{...prev,members:prev.members.map((m:Item,i:number)=>i===index?{...m,pendingGameId:undefined,id:row.id,name:row.name}:m)}:prev);
    if(existing){link(existing);return;}
    setBusy(true);setError('');
    const result=await supabase.from('characters').insert({user_id:userId,game_account_id:accountId,name:displayCharacter(c),level:1,eidolons:0,path:c.path,element:c.element,trace_levels:{},progress:{ascension:0},source_metadata:{game_character_id:c.id}}).select('id,name,source_metadata,path,element').single();
    if(result.error)setError(result.error.message);else if(result.data){setCharacters(prev=>[...prev,result.data]);link(result.data);}
    setBusy(false);
  };
  const visible=useMemo(()=>rows.filter(i=>JSON.stringify(i).toLowerCase().includes(filter.toLowerCase())),[rows,filter]);

  const openNew=()=>{setError('');setEditingId(null);setEditing(makeEditable(newValue(table),config.fields));};
  const openEdit=(row:Item)=>{setError('');setEditingId(row.id);setEditing({...makeEditable(row,config.fields),catalogueId:String(row.source_metadata?.game_character_id??row.source_metadata?.game_light_cone_id??readRelicSetId(row)??''),equipmentLinks:{...(row.source_metadata?.equipment_links??{})},roadmapLinks:{...(row.source_metadata?.roadmap_links??{})}});};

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
          if(['sheet_stats','target_stats'].includes(field.key)&&Array.isArray(parsed)&&parsed.some(r=>r&&typeof r==='object'&&('stat' in r)&&(!String(r.stat??'').trim()||!String(r.value??r.amount??'').trim()))){setError('Choose a stat and enter its value, or remove the unfinished row.');return;}
          payload[field.key]=parsed;
        }catch {setError(field.label+' must contain valid JSON.');return;}
      }else if(field.kind==='members'){
        if(!Array.isArray(value)){setError('Invalid team members.');return;}
        if(value.some(m=>m.pendingGameId&&!findOwned(m))){setError('Confirm Add to roster for newly selected characters, or remove those slots before saving.');return;}
        payload[field.key]=value.filter(m=>m.id||m.name).map(m=>{const {pendingGameId,...stored}=m;const c=findOwned(m);return c?{...stored,id:c.id,name:c.name}:stored;});
        const ids=payload[field.key].map((m:Item)=>m.id).filter(Boolean);
        if(new Set(ids).size!==ids.length){setError('A character cannot occupy two team slots.');return;}
      }else if(field.kind==='number'){
        payload[field.key]=value===''||value==null?null:Number(value);
        if(payload[field.key]!==null&&!Number.isFinite(payload[field.key])){setError(field.label+' must be a number.');return;}
      }else {
        payload[field.key]=String(value??'').trim()||null;
      }
    }
    const previous=rows.find(r=>r.id===editingId);
    if(table==='characters'||table==='light_cones'){
      const key=table==='characters'?'game_character_id':'game_light_cone_id';
      const entries=table==='characters'?catalogue?.characters:catalogue?.light_cones;
      const selected=entries?.[editing.catalogueId];
      const meta={...(previous?.source_metadata??{})};
      if(selected){if(table==='characters'&&characters.some(c=>c.id!==editingId&&(String(c.source_metadata?.game_character_id??'')===selected.id||alias(c.name)===alias(displayCharacter(selected as GameCharacter))))){setError('This character is already in your roster.');return;}meta[key]=selected.id;payload.name=table==='characters'?displayCharacter(selected as GameCharacter):selected.name;if(table==='characters'){payload.path=selected.path;payload.element=(selected as GameCharacter).element;}}
      else if(previous?.name!==payload.name||(catalogue&&editing.catalogueId===''))delete meta[key];
      payload.source_metadata=meta;
    }
    if(table==='characters'){
      const progress=payload.progress??{};
      if(progress.ascension!==undefined&&progress.ascension!==null&&progress.ascension!==''&&!legalAscension(Number(payload.level),Number(progress.ascension))){setError('Ascension must support the selected character level.');return;}
    }
    if(table==='character_builds'||table==='roadmap_tasks'){
      const meta={...(previous?.source_metadata??{})};
      if(table==='character_builds'){
        const linked=editing.equipmentLinks??{};
        const old=previous?.source_metadata?.equipment_links??{};
        const valid=(key:string,id:unknown,items:Item[])=>!id||old[key]===id||items.some(x=>x.id===id);
        if(!valid('cone',linked.cone,references.light_cones??[])||['head','hands','body','feet','sphere','rope'].some(slot=>!valid(slot,linked[slot],(references.relics??[]).filter(x=>x.slot===slot)))){setError('Choose valid owned equipment from this account.');return;}
        meta.equipment_links=linked;
      }else{
        const linked=editing.roadmapLinks??{},old=previous?.source_metadata?.roadmap_links??{};
        for(const [key,items] of [['character',characters],['team',references.teams??[]],['build',references.character_builds??[]]] as const){
          if(linked[key]&&linked[key]!==old[key]&&!items.some(x=>x.id===linked[key])){setError('Choose an available '+key+' from this account.');return;}
        }
        meta.roadmap_links=linked;
      }
      payload.source_metadata=meta;
    }
    if(table==='relics'){
      const selected=catalogue?.relic_sets[editing.catalogueId];
      if(selected){if(!relicSetsForSlot(catalogue!.relic_sets,payload.slot).some(x=>x.id===selected.id)){setError('Choose a relic set compatible with this slot.');return;}payload.set_name=selected.name;}
      const id=selected?.id??(previous&&previous.set_name===payload.set_name?readRelicSetId(previous):null);
      if(selected){const main=normalizeStat(payload.main_stat);try{validateRelic(payload.slot as RelicSlot,main,readSubstats(payload.substats));}catch(e){setError(e instanceof Error?e.message:'Invalid relic');return;}const amount=mainStatValue(Number(payload.rarity),Number(payload.level),main);if(amount===null){setError('Invalid relic rarity, level or main stat.');return;}payload.main_stat_value=amount;}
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
    {catalogueError&&<p className="studio-warning">{catalogueError}</p>}
    {editing&&<div className="panel data-form">
      <div className="section-title"><h3>{editingId?'Edit':'Add'} {config.singular}</h3><button className="ghost" disabled={busy} onClick={()=>setEditing(null)}><X size={16}/> Cancel</button></div>
      <div className="field-grid">{config.fields.map(field=><label key={field.key} className={'data-field '+(field.kind==='textarea'||field.kind==='json'||field.kind==='members'?'wide':'')}>
        <span>{field.label}{field.required?' *':''}</span>
        {field.kind==='members'?<div className="data-field">{(editing.members??[]).map((m:Item,i:number)=>{
          const owned=findOwned(m),candidate=catalogue?.characters[m.pendingGameId]??catalogMatch(m.name);
          const choices=Object.values(catalogue?.characters??{}).filter(c=>!characters.some(x=>String(x.source_metadata?.game_character_id??'')===c.id||alias(x.name)===alias(displayCharacter(c)))).sort((a,b)=>displayCharacter(a).localeCompare(displayCharacter(b)));
          const selected=owned?'owned:'+owned.id:candidate?'catalogue:'+candidate.id:'';
          const update=(next:Item)=>setEditing(prev=>prev?{...prev,members:prev.members.map((old:Item,j:number)=>i===j?next:old)}:prev);
          return <div key={i} className="data-field">
            <div className="tool-row"><select aria-label={'Team member '+(i+1)} disabled={busy} value={selected} onChange={e=>{
              const value=e.target.value;
              if(value.startsWith('owned:')){const c=characters.find(x=>x.id===value.slice(6));if(c)update({id:c.id,name:c.name});}
              else if(value.startsWith('catalogue:')){const c=catalogue?.characters[value.slice(10)];if(c)update({name:displayCharacter(c),pendingGameId:c.id});}
              else update({name:''});
            }}>
              <option value="">{m.name?'Unlinked: '+m.name:'Choose character'}</option>
              <optgroup label="Owned characters">{characters.map(c=><option key={c.id} value={'owned:'+c.id}>{c.name} (owned)</option>)}</optgroup>
              <optgroup label="Not in roster">{choices.map(c=><option key={c.id} value={'catalogue:'+c.id}>{displayCharacter(c)} (not owned)</option>)}
              {candidate&&!owned&&!choices.some(c=>c.id===candidate.id)&&<option value={'catalogue:'+candidate.id}>{displayCharacter(candidate)} (link required)</option>}</optgroup>
            </select><button type="button" disabled={busy} onClick={()=>setEditing({...editing,members:editing.members.filter((_:Item,j:number)=>j!==i)})}>Remove</button></div>
            {owned?<small>Linked to owned roster</small>:candidate?<div className="tool-row"><small>Not linked to roster</small><button type="button" disabled={busy} onClick={()=>void addMissing(i,candidate.id)}>Add {displayCharacter(candidate)} to roster</button></div>:m.name?<small>Unlinked legacy name — choose a character to link.</small>:null}
          </div>;
        })}<button type="button" disabled={busy||(editing.members??[]).length>=8} onClick={()=>setEditing({...editing,members:[...(editing.members??[]),{name:''}]})}>Add team slot</button><small>Choosing an unowned character does not create a record. Use Add to roster to confirm. Save to cloud to save the team.</small></div>:
        catalogue&&((table==='characters'||table==='light_cones')&&field.key==='name'||table==='relics'&&field.key==='set_name')?<><select aria-label="Game catalogue selection" value={editing.catalogueId??''} onChange={e=>{const id=e.target.value;const c=(table==='characters'?catalogue.characters:table==='light_cones'?catalogue.light_cones:catalogue.relic_sets)[id];setEditing({...editing,catalogueId:id,...(c?table==='characters'?{name:displayCharacter(c as GameCharacter),path:(c as GameCharacter).path,element:(c as GameCharacter).element}:table==='light_cones'?{name:c.name}:{set_name:c.name}:{})});}}><option value="">Manual / legacy entry</option>{editing.catalogueId&&!(table==='characters'?catalogue.characters:table==='light_cones'?catalogue.light_cones:catalogue.relic_sets)[editing.catalogueId]&&<option value={editing.catalogueId}>Unavailable saved entry — {editing[field.key]}</option>}{(table==='relics'?relicSetsForSlot(catalogue.relic_sets,editing.slot):Object.values(table==='characters'?catalogue.characters:catalogue.light_cones)).map(c=><option key={c.id} value={c.id}>{table==='characters'?displayCharacter(c as GameCharacter):c.name}</option>)}</select>{!editing.catalogueId&&<input aria-label={'Manual '+field.label} value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}/>}</>:
        field.key==='trace_levels'?<TraceEditor character={catalogue?.characters[editing.catalogueId]??catalogMatch(editing.name)} skills={catalogue?.character_skills??{}} trees={catalogue?.character_skill_trees??{}} value={editing.trace_levels??'{}'} onChange={value=>setEditing(prev=>prev?{...prev,trace_levels:value}:prev)} ascension={effectiveAscension(Number(editing.level),parseEditorObject(editing.progress??'{}')?.ascension)}/>:
        field.key==='substats'?<SubstatEditor value={editing.substats??'[]'} main={editing.main_stat??''} onChange={value=>setEditing(prev=>prev?{...prev,substats:value}:prev)}/>:
        field.key==='progress'?<><label>Ascension stage<select value={String(parseEditorObject(editing.progress??'{}')?.ascension??'')} onChange={e=>{const p=parseEditorObject(editing.progress??'{}');if(!p)return;const next={...p};if(e.target.value==='')delete next.ascension;else next.ascension=Number(e.target.value);setEditing({...editing,progress:JSON.stringify(next,null,2)});}}><option value="">Not recorded</option>{Array.from({length:7},(_,i)=><option key={i} value={i} disabled={!legalAscension(Number(editing.level),i)}>A{i}</option>)}</select></label></>:
        (field.key==='sheet_stats'||field.key==='target_stats')?<BuildStatEditor label={field.label} value={editing[field.key]??'[]'} onChange={value=>setEditing(prev=>prev?{...prev,[field.key]:value}:prev)}/>:
        table==='relics'&&field.key==='main_stat'?<select value={editing.main_stat??''} onChange={e=>setEditing({...editing,main_stat:e.target.value})}><option value="">Choose main stat</option>{(MAIN_STATS[editing.slot as RelicSlot]??[]).map(v=><option key={v}>{v}</option>)}</select>:
        table==='relics'&&field.key==='main_stat_value'&&editing.catalogueId?<input readOnly value={mainStatValue(Number(editing.rarity),Number(editing.level),editing.main_stat)??''}/>:
        field.kind==='select'?<select value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value,...(table==='relics'&&field.key==='slot'?{catalogueId:'',main_stat:''}:{})})}>
          {!field.required&&<option value="">Not specified</option>}
          {field.options?.map(option=><option key={option} value={option}>{option.replace(/_/g,' ')}</option>)}
        </select>:field.kind==='character'?<LinkedSelect label={field.label} value={editing[field.key]??''} options={characters.map(c=>({id:c.id,name:c.name}))} onChange={value=>setEditing({...editing,[field.key]:value})} placeholder="Not equipped / linked"/>:field.kind==='json'?<small>Saved data is retained internally.</small>:field.kind==='textarea'?<textarea rows={3} value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}/>:
        <input type={field.kind==='number'?'number':'text'} value={editing[field.key]??''} onChange={e=>setEditing({...editing,[field.key]:e.target.value})}/>}
      </label>)}</div>
      {table==='character_builds'&&<div className="data-field"><h4>Linked build equipment</h4><p>Optional saved loadout references. These do not equip, move or duplicate inventory. Build Studio combat stats continue to use currently equipped items.</p>{['cone','head','hands','body','feet','sphere','rope'].map(slot=><label key={slot}>{slot==='cone'?'Light Cone':slot}<LinkedSelect label={'Build '+slot} value={editing.equipmentLinks?.[slot]??''} options={(slot==='cone'?references.light_cones??[]:(references.relics??[]).filter(r=>r.slot===slot)).map(r=>({id:r.id,name:slot==='cone'?r.name+' · S'+(r.superimposition??'?'):r.set_name+' · +'+(r.level??'?')+' · '+(r.main_stat??'')}))} onChange={id=>setEditing({...editing,equipmentLinks:{...editing.equipmentLinks,[slot]:id}})}/></label>)}</div>}
      {table==='roadmap_tasks'&&<div className="data-field"><h4>Related records</h4>{(['character','team','build'] as const).map(key=><label key={key}>{key}<LinkedSelect label={'Related '+key} value={editing.roadmapLinks?.[key]??''} options={(key==='character'?characters:key==='team'?references.teams??[]:references.character_builds??[]).map(r=>({id:r.id,name:r.name}))} onChange={id=>setEditing({...editing,roadmapLinks:{...editing.roadmapLinks,[key]:id}})}/></label>)}</div>}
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
        {table==='roadmap_tasks'&&Object.entries(row.source_metadata?.roadmap_links??{}).filter(([,id])=>id).map(([key,id])=>{const items=key==='character'?characters:key==='team'?references.teams??[]:references.character_builds??[];return <p key={key}>{key}: {items.find(r=>r.id===id)?.name??'Unavailable saved reference'}</p>;})}
        {table==='character_builds'&&Object.entries(row.source_metadata?.equipment_links??{}).filter(([,id])=>id).map(([key,id])=>{const items=key==='cone'?references.light_cones??[]:references.relics??[];const item=items.find(r=>r.id===id);return <p key={key}>{key}: {item?.name??item?.set_name??'Unavailable saved reference'}</p>;})}
        <div className="tool-row"><button className="ghost" disabled={busy} onClick={()=>openEdit(row)}><Pencil size={15}/> Edit</button>
          {table==='teams'&&<button className="ghost" disabled={busy} onClick={()=>void duplicateTeam(row)}><Copy size={15}/> Duplicate</button>}
          <button className="ghost" disabled={busy} onClick={()=>void remove(row)}><Trash2 size={15}/> Delete</button></div>
      </article>)}</div>}
  </section>;
}
