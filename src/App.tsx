import { useEffect, useMemo, useState } from 'react';
import { Orbit, LayoutDashboard, Layers, Users, BookOpen, SlidersHorizontal, FlaskConical, Map, Plus, Pencil, Copy, Download, Upload, Trash2, Check, X, CloudOff } from 'lucide-react';

type Team = { id: string; name: string; members: string[] };
type GameAccount = { id: string; name: string; teams: Team[]; createdAt: string };
type View = 'overview' | 'teams' | 'suggested' | 'builds' | 'combat' | 'roadmap';
const STORE_KEY = 'pathbound-v2-prototype-v1';
const makeId = () => crypto.randomUUID();
const safeAccounts = (value: unknown): GameAccount[] => {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is GameAccount => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.teams) && x.teams.every((t: unknown) => !!t && typeof t === 'object' && typeof (t as Team).name === 'string' && Array.isArray((t as Team).members))).map(x => ({...x,teams:x.teams.map(t=>({...t,id:t.id || makeId(),members:t.members.filter(m=>typeof m==='string')}))}));
};
const navigation: {id: View; label: string; icon: typeof Orbit}[] = [
  {id:'overview',label:'Account Overview',icon:LayoutDashboard},
  {id:'teams',label:'Teams',icon:Users},
  {id:'suggested',label:'Suggested Builds',icon:BookOpen},
  {id:'builds',label:'My Builds',icon:SlidersHorizontal},
  {id:'combat',label:'Combat Lab',icon:FlaskConical},
  {id:'roadmap',label:'Roadmap',icon:Map},
];
export default function App() {
  const [accounts,setAccounts] = useState<GameAccount[]>(() => {
    try { return safeAccounts(JSON.parse(localStorage.getItem(STORE_KEY)||'[]')); }
    catch { return []; }
  });
  const [view,setView] = useState<View>('overview');
  const [selected,setSelected] = useState('');
  const [importText,setImportText] = useState('');
  const [importOpen,setImportOpen] = useState(false);
  const [importError,setImportError] = useState('');
  const [pendingImport,setPendingImport] = useState<GameAccount[]>([]);
  const [notice,setNotice] = useState('');
  useEffect(()=>{ localStorage.setItem(STORE_KEY,JSON.stringify(accounts)); },[accounts]);
  useEffect(()=>{ if(accounts.length && !accounts.some(a=>a.id===selected)) setSelected(accounts[0].id); },[accounts,selected]);
  const active=useMemo(()=>accounts.find(a=>a.id===selected),[accounts,selected]);
  const addAccount=()=>{const name=window.prompt('Name this game account (e.g. Nihility, Hunt, Destruction)')?.trim(); if(!name)return;const a={id:makeId(),name,teams:[],createdAt:new Date().toISOString()};setAccounts(old=>[...old,a]);setSelected(a.id);setNotice('Account added to this browser. Cloud sync is not set up yet.');};
  const renameAccount=(a:GameAccount)=>{const name=window.prompt('Rename game account',a.name)?.trim(); if(!name)return;setAccounts(old=>old.map(x=>x.id===a.id?{...x,name}:x));};
  const addTeam=()=>{if(!active)return;const name=window.prompt('Team name')?.trim();if(!name)return;setAccounts(old=>old.map(a=>a.id!==active.id?a:{...a,teams:[...a.teams,{id:makeId(),name,members:[]}] }));};
  const duplicateTeam=(team:Team)=>{if(!active)return;setAccounts(old=>old.map(a=>a.id!==active.id?a:{...a,teams:[...a.teams,{...team,id:makeId(),name:team.name+' (copy)',members:[...team.members]}]}));setNotice('Team composition duplicated. No relic inventory was copied.');};
  const exportAccounts=()=>{const payload={format:'pathbound-account-export',version:1,accounts};const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='pathbound-prototype-backup.json';link.click();URL.revokeObjectURL(url);};
  const stageImport=()=>{try {const p=JSON.parse(importText);if(p?.format!=='pathbound-account-export'||p.version!==1) throw Error('Unsupported format or version');const next=safeAccounts(p.accounts);if(!next.length)throw Error('No valid game accounts in file');setPendingImport(next);setImportError('');}catch(err){setImportError(err instanceof Error?err.message:'Could not read import');setPendingImport([]);}};
  const confirmImport=()=>{ // Import as new accounts, assigning fresh IDs; do not replace existing accounts.
    setAccounts(old=>[...old,...pendingImport.map(a=>({...a,id:makeId(),name:old.some(o=>o.name===a.name)?a.name+' (imported)':a.name,teams:a.teams.map(t=>({...t,id:makeId()}))}))]);
    setPendingImport([]);setImportText('');setImportOpen(false);setNotice('Imported as additional accounts. No existing account was overwritten.');
  };
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><Orbit size={30}/><div><strong>PATHBOUND</strong><small>BUILD PLANNER / V2 FOUNDATION</small></div></div>
      <div className="account-pick"><label>GAME ACCOUNT</label><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select an account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className="ghost full" onClick={addAccount}><Plus size={16}/> Add Game Account</button></div>
      <nav>{navigation.map(n=><button className={view===n.id?'nav active':'nav'} onClick={()=>setView(n.id)} key={n.id}><n.icon size={18}/>{n.label}</button>)}</nav>
      <div className="sidebar-footer"><CloudOff size={16}/> Local prototype · No cloud sync yet</div>
    </aside>
    <main>
      <header><div><span className="eyebrow">PATHBOUND / {view.replace('-',' ').toUpperCase()}</span><h1>{navigation.find(n=>n.id===view)?.label}</h1></div><span className="status">Foundation preview</span></header>
      <div className="alert"><CloudOff size={18}/><span><b>Setup phase:</b> This first version saves locally in your current browser only. Supabase sign-in, cross-device sync, actual relic input, and the validated Combat Lab have not been connected yet.</span></div>
      {notice&&<div className="notice"><Check size={16}/>{notice}<button onClick={()=>setNotice('')} aria-label="Dismiss"><X size={14}/></button></div>}
      {view==='overview' && <section><div className="section-title"><div><h2>My Game Accounts</h2><p>Each game account will have independent characters, relics, builds and teams.</p></div><button className="primary" onClick={addAccount}><Plus size={17}/> Add Game Account</button></div>
        {accounts.length===0?<div className="empty"><Layers size={40}/><h3>No game accounts yet</h3><p>Create an account to test the new multi-account structure. Your personal profiles have not been placed in the public code.</p></div>:<div className="account-grid">{accounts.map(a=><article className="panel" key={a.id}><div className="panel-top"><span className="account-avatar"><Orbit/></span><button className="ghost" title="Rename account" onClick={()=>renameAccount(a)}><Pencil size={16}/></button></div><h3>{a.name}</h3><p>{a.teams.length} team preset{a.teams.length!==1?'s':''}</p><button className="ghost" onClick={()=>{setSelected(a.id);setView('teams');}}>Manage teams →</button></article>)}</div>}
        <div className="tool-row"><button className="ghost" onClick={exportAccounts}><Download size={16}/> Export prototype backup</button><button className="ghost" onClick={()=>setImportOpen(v=>!v)}><Upload size={16}/> Import Account</button></div>
        {importOpen&&<div className="panel"><h3>Import account profiles</h3><p>Paste a Pathbound prototype JSON backup. Imports always create new accounts; existing ones cannot be overwritten.</p><textarea rows={6} value={importText} onChange={e=>{setImportText(e.target.value);setPendingImport([]);}} placeholder='Paste exported Pathbound JSON here'/><div className="tool-row"><button className="ghost" onClick={stageImport}>Preview import</button>{pendingImport.length>0&&<button className="primary" onClick={confirmImport}>Confirm import of {pendingImport.length} account(s)</button>}</div>{pendingImport.length>0&&<p>Accounts to add: {pendingImport.map(a=>a.name).join(', ')}</p>}{importError&&<p className="error">{importError}</p>}</div>}
      </section>}
      {view==='teams'&&<section><div className="section-title"><div><h2>{active?active.name+' · Teams':'Teams'}</h2><p>Duplicate a composition without duplicating owned gear.</p></div><button className="primary" onClick={addTeam} disabled={!active}><Plus size={17}/> New team</button></div>{!active?<div className="empty">Add a game account first.</div>:active.teams.length===0?<div className="empty">No team presets in this account yet.</div>:<div className="account-grid">{active.teams.map(t=><article className="panel" key={t.id}><h3>{t.name}</h3><p>{t.members.length? t.members.join(' · '):'Empty composition'}</p><div className="tool-row"><button className="ghost" onClick={()=>duplicateTeam(t)}><Copy size={15}/> Duplicate Team</button><button className="ghost" title="Delete team" onClick={()=>{if(window.confirm('Delete this team preset?')) setAccounts(old=>old.map(a=>a.id!==active.id?a:{...a,teams:a.teams.filter(x=>x.id!==t.id)}));}}><Trash2 size={15}/></button></div></article>)}</div>}</section>}
      {view!=='overview'&&view!=='teams'&&<section className="empty"><FlaskConical size={42}/><h3>{navigation.find(n=>n.id===view)?.label} — being built</h3><p>This dedicated view is reserved for the upcoming migration. No estimated combat stats will be displayed until the calculation engine is validated against game data.</p></section>}
      <footer>Pathbound v0.1 foundation · Not affiliated with HoYoverse</footer>
    </main>
  </div>;
}
