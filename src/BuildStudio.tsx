import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, BarChart3, Check, CircleHelp, Gem, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Sparkles, Sword, Target, Users } from 'lucide-react';
import { supabase } from './supabase';

type RecordRow = Record<string, unknown> & { id:string };
type Character = RecordRow & { name:string; level?:number|null; eidolons?:number|null; path?:string|null; element?:string|null };
type Cone = RecordRow & { name:string; level?:number|null; superimposition?:number|null; equipped_character_id?:string|null };
type Relic = RecordRow & { set_name:string; slot:string; level?:number|null; main_stat?:string|null; main_stat_value?:number|null; substats?:unknown; equipped_character_id?:string|null };
type Build = RecordRow & { name:string; character_id?:string|null; sheet_stats?:unknown; target_stats?:unknown; status?:string|null };
type CatalogueCharacter = { id:string; name:string; icon?:string; portrait?:string; element?:string; path?:string };
const ASSET_BASE='https://vizualabstract.github.io/StarRailStaticAPI/assets/';
const CHARACTER_INDEX='https://vizualabstract.github.io/StarRailStaticAPI/db/en/characters.json';
const slots=[{key:'head',name:'Head'},{key:'hands',name:'Hands'},{key:'body',name:'Body'},{key:'feet',name:'Feet'},{key:'sphere',name:'Planar Sphere'},{key:'rope',name:'Link Rope'}] as const;
type GearSlot=typeof slots[number]['key']|'cone';

function normalized(value:unknown) { return String(value||'').toLowerCase().replace(/[^a-z0-9]/g,''); }
function asset(path:unknown) {
  return typeof path==='string' && /^(icon|image)\/[a-zA-Z0-9_\/-]+\.png$/.test(path) ? ASSET_BASE+path : undefined;
}
function statLines(value:unknown):{label:string;value:string}[] {
  if(Array.isArray(value)) return value.slice(0,24).map(entry=>{
    if(typeof entry==='object'&&entry!==null){
      const r=entry as Record<string,unknown>;
      return {label:String(r.stat||r.name||r.label||'Stat'),value:String(r.value??r.amount??'—')};
    }
    return {label:'Stat',value:String(entry)};
  });
  if(value&&typeof value==='object') return Object.entries(value as Record<string,unknown>).slice(0,24).map(([label,v])=>({label,value:String(v)}));
  return [];
}
function substatText(value:unknown) {
  const entries=statLines(value);
  return entries.length?entries.slice(0,4).map(s=>s.label+' '+s.value).join(' · '):'Substats not recorded';
}

export default function BuildStudio({accountId,userId,onManage}:{accountId:string;userId:string;onManage:(view:'characters'|'cones'|'relics'|'builds')=>void}) {
  const [characters,setCharacters]=useState<Character[]>([]);
  const [cones,setCones]=useState<Cone[]>([]);
  const [relics,setRelics]=useState<Relic[]>([]);
  const [builds,setBuilds]=useState<Build[]>([]);
  const [catalogue,setCatalogue]=useState<CatalogueCharacter[]>([]);
  const [selected,setSelected]=useState('');
  const [search,setSearch]=useState('');
  const [slot,setSlot]=useState<GearSlot|null>(null);
  const [showOptimizer,setShowOptimizer]=useState(false);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const reload=useCallback(async()=>{
    if(!supabase)return;
    setLoading(true);setError('');
    const client=supabase;
    const tables=['characters','light_cones','relics','character_builds'] as const;
    const responses=await Promise.all(tables.map(t=>client.from(t).select('*').eq('user_id',userId).eq('game_account_id',accountId)));
    const failure=responses.find(r=>r.error);
    if(failure?.error) setError(failure.error.message);
    else {
      setCharacters(responses[0].data as Character[]);
      setCones(responses[1].data as Cone[]);
      setRelics(responses[2].data as Relic[]);
      setBuilds(responses[3].data as Build[]);
    }
    setLoading(false);
  },[userId,accountId]);
  useEffect(()=>{setSelected('');setSlot(null);void reload();},[reload]);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(CHARACTER_INDEX,{signal:controller.signal}).then(res=>{
      if(!res.ok)throw Error('Game asset directory unavailable');
      return res.json() as Promise<Record<string,CatalogueCharacter>>;
    }).then(data=>setCatalogue(Object.values(data))).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!characters.some(c=>c.id===selected)) setSelected(characters[0]?.id||'');
  },[characters,selected]);
  const character=characters.find(c=>c.id===selected);
  const catalogMatch=(name:string)=>catalogue.find(c=>normalized(c.name)===normalized(name));
  const matched=character?catalogMatch(character.name):undefined;
  const image=asset(matched?.portrait||matched?.icon);
  const visible=useMemo(()=>characters.filter(c=>c.name.toLowerCase().includes(search.toLowerCase())),[characters,search]);
  const selectedCone=cones.find(c=>c.equipped_character_id===selected);
  const equipped=(key:string)=>relics.find(r=>r.equipped_character_id===selected&&r.slot===key);
  const build=builds.find(b=>b.character_id===selected);
  const sheet=statLines(build?.sheet_stats);
  const target=statLines(build?.target_stats);
  const relevantItems=slot==='cone'?cones:relics.filter(r=>r.slot===slot);
  const currentForSlot=slot==='cone'?selectedCone:slot?equipped(slot):undefined;

  const setGear=async(item:Relic|Cone|null)=>{
    if(!supabase||!slot||!character||busy)return;
    setBusy(true);setError('');setNotice('');
    const table=slot==='cone'?'light_cones':'relics';
    const existing=currentForSlot;
    if(item?.id===existing?.id){setSlot(null);setBusy(false);return;}
    // Update the existing assignment first, and attempt to restore it if
    // the incoming assignment fails. Do not claim atomicity here.
    if(existing){
      const removed=await supabase.from(table).update({equipped_character_id:null}).eq('id',existing.id).eq('game_account_id',accountId).eq('user_id',userId);
      if(removed.error){setError(removed.error.message);setBusy(false);return;}
    }
    if(item){
      const result=await supabase.from(table).update({equipped_character_id:selected}).eq('id',item.id).eq('game_account_id',accountId).eq('user_id',userId);
      if(result.error){
        if(existing)await supabase.from(table).update({equipped_character_id:selected}).eq('id',existing.id).eq('game_account_id',accountId).eq('user_id',userId);
        setError('Equip failed: '+result.error.message+'. Reload to confirm equipment assignments.');
        await reload();setBusy(false);return;
      }
    }
    await reload();
    setBusy(false);setSlot(null);
    setNotice(item?'Equipment assignment saved to Supabase.':'Equipment unequipped.');
  };

  return <section className="studio">
    <div className="studio-heading">
      <div><div className="studio-eyebrow"><Sparkles size={15}/> BUILD STUDIO / CLOUD WORKSPACE</div>
        <h2>Character Builder</h2>
        <p>Visual loadouts, linked inventory and stat targets — scoped to your selected game account.</p></div>
      <button className="ghost" onClick={()=>void reload()} disabled={busy||loading}><RefreshCw size={15}/> Refresh</button>
    </div>
    {error&&<div className="alert error" role="alert">{error}</div>}
    {notice&&<div className="notice" role="status"><Check size={15}/>{notice}</div>}
    <div className="studio-layout">
      <aside className="studio-roster">
        <div className="studio-subheading"><strong>Character roster</strong><span>{characters.length}</span></div>
        <label className="studio-search"><Search size={15}/><input placeholder="Find a character" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <div className="studio-roster-list">
          {visible.map(c=>{
            const meta=catalogMatch(c.name);
            return <button key={c.id} className={'studio-roster-card '+(selected===c.id?'active':'')} onClick={()=>{setSelected(c.id);setSlot(null);setShowOptimizer(false);}}>
              {asset(meta?.icon)?<img alt="" src={asset(meta?.icon)}/>:<span className="studio-monogram">{c.name.slice(0,2).toUpperCase()}</span>}
              <span><strong>{c.name}</strong><small>{c.path||meta?.path||'Path unknown'} · {c.level?'Lv '+c.level:'Level not set'}</small></span>
            </button>;
          })}
          {!loading&&visible.length===0&&<p className="studio-help">No matching characters. Your existing HTML data will be migrated in Phase 4.</p>}
        </div>
        <button className="ghost full" onClick={()=>onManage('characters')}>Manage roster</button>
      </aside>
      <div className="studio-main">
        {!character?<div className="studio-welcome"><Users size={36}/><h3>{loading?'Loading cloud builds…':'No characters yet'}</h3>
          <p>Your original dashboard roster is coming in Phase 4. The workspace will use it without forcing you to reenter your characters.</p></div>:
        <>
          <div className="studio-hero">
            <div className="studio-hero-text">
              <span className="studio-eyebrow">SELECTED CHARACTER</span>
              <h2>{character.name}</h2>
              <div className="studio-pills"><span>{character.path||matched?.path||'Unknown Path'}</span><span>{character.element||matched?.element||'Unknown Element'}</span><span>Lv. {character.level??'—'}</span><span>E{character.eidolons??'—'}</span></div>
              <div className="studio-hero-actions"><button className="ghost" onClick={()=>onManage('characters')}><SlidersHorizontal size={14}/> Edit character</button><button className="ghost" onClick={()=>onManage('builds')}><BarChart3 size={14}/> Edit build stats</button></div>
            </div>
            <div className="studio-art">{image?<img src={image} alt={character.name+' character portrait'}/>:<div className="studio-noart"><Sparkles size={44}/><span>Portrait unavailable</span></div>}</div>
          </div>
          <div className="studio-tabs"><button className={!showOptimizer?'active':''} onClick={()=>setShowOptimizer(false)}><ShieldCheck size={16}/> Loadout & stats</button><button className={showOptimizer?'active':''} onClick={()=>setShowOptimizer(true)}><Target size={16}/> Optimization lab</button></div>
          {showOptimizer?<div className="studio-panel">
            <div className="studio-subheading"><strong>Optimization workspace</strong><span>Foundation</span></div>
            <div className="optimizer-steps">
              <div><Gem size={24}/><strong>{relics.length} relics inventoried</strong><span>Inventory can be filtered and equipped from your cloud account.</span></div>
              <div><Target size={24}/><strong>{target.length} stat targets recorded</strong><span>Targets are stored with the selected character build.</span></div>
              <div><CircleHelp size={24}/><strong>Calculation engine not yet validated</strong><span>Damage simulations, relic scores and ranked combinations remain disabled rather than showing misleading numbers.</span></div>
            </div>
            <p className="studio-help">Planned: validated substat scoring, per-character stat weights, speed constraints, set bonuses, buffs, and candidate-combination search. Build data remains private to this account.</p>
          </div>:<>
            <div className="studio-grid-title"><h3>Equipped gear</h3><span>Click a slot to choose from your inventory</span></div>
            <div className="studio-loadout">
              <button className="studio-gear cone" onClick={()=>setSlot('cone')}><span className="studio-slot-label"><Sword size={16}/> Light Cone</span>
                <strong>{selectedCone?.name||'Not equipped'}</strong><small>{selectedCone?'Lv. '+(selectedCone.level??'—')+' · S'+(selectedCone.superimposition??'—'):'Select a Light Cone'}</small>
              </button>
              {slots.map(s=>{const r=equipped(s.key);return <button key={s.key} className="studio-gear" onClick={()=>setSlot(s.key)}>
                <span className="studio-slot-label"><Gem size={15}/>{s.name}</span>
                <strong>{r?.set_name||'Empty slot'}</strong><small>{r?(r.main_stat||'Main stat unknown')+' · +'+(r.level??'?'):'Choose from inventory'}</small>
              </button>;})}
            </div>
            <div className="studio-stat-panels">
              <div className="studio-panel"><div className="studio-subheading"><strong>Recorded character stats</strong><span>{build?.name||'No linked build'}</span></div>
                {sheet.length?<div className="studio-stat-list">{sheet.map((s,i)=><div key={i}><span>{s.label}</span><strong>{s.value}</strong></div>)}</div>:<p className="studio-help">No recorded sheet stats yet. Open My Builds to add the actual values. No calculated or invented stats are displayed.</p>}
              </div>
              <div className="studio-panel"><div className="studio-subheading"><strong>Optimization targets</strong><span>{target.length} targets</span></div>
                {target.length?<div className="studio-stat-list">{target.map((s,i)=><div key={i}><span>{s.label}</span><strong>{s.value}</strong></div>)}</div>:<p className="studio-help">Add target stats in My Builds to begin tracking your optimization goals.</p>}
              </div>
            </div>
          </>}
        </>}
      </div>
    </div>
    {slot&&character&&<div className="studio-overlay" onClick={()=>setSlot(null)}><div className="studio-drawer" role="dialog" aria-modal="true" aria-label="Equipment selector" onClick={e=>e.stopPropagation()}>
      <div className="studio-drawer-top"><div><span className="studio-eyebrow">EQUIPMENT INVENTORY</span><h3>{slot==='cone'?'Light Cones':slots.find(s=>s.key===slot)?.name}</h3></div><button className="ghost" onClick={()=>setSlot(null)}>Close</button></div>
      <p>Choose an item to equip to {character.name}. Switching equipment updates your private Supabase inventory.</p>
      <div className="studio-drawer-list">
        {relevantItems.map(item=>{
          const isEquipped=item.equipped_character_id===selected;
          const elsewhere=item.equipped_character_id&&item.equipped_character_id!==selected;
          const label=slot==='cone'?(item as Cone).name:(item as Relic).set_name;
          return <button key={item.id} disabled={busy||!!elsewhere} className={'studio-inventory-option '+(isEquipped?'selected':'')} onClick={()=>void setGear(item)}>
            <Gem size={20}/><span><strong>{label}</strong><small>{slot==='cone'?'Lv '+((item as Cone).level??'—')+' · S'+((item as Cone).superimposition??'—'):(item as Relic).main_stat+' · '+substatText((item as Relic).substats)}</small></span>
            {isEquipped?<span className="studio-equipped">Equipped</span>:elsewhere?<span className="studio-equipped">In use</span>:<ArrowLeftRight size={16}/>}
          </button>;
        })}
        {!relevantItems.length&&<div className="studio-help">No items in this slot. Add equipment through the inventory manager.</div>}
      </div>
      <div className="studio-drawer-actions"><button className="ghost" onClick={()=>{setSlot(null);onManage(slot==='cone'?'cones':'relics')}}>Open inventory manager</button>
        {!!currentForSlot&&<button className="ghost" disabled={busy} onClick={()=>void setGear(null)}>Unequip current</button>}</div>
    </div></div>}
  </section>;
}
