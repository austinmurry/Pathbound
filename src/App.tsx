import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import Auth from './Auth';
import DataManager from './DataManager';
import BuildStudio from './BuildStudio';
import { Orbit, LayoutDashboard, Layers, Users, BookOpen, SlidersHorizontal, Map, Plus, Pencil, Copy, Download, Upload, Trash2, Check, X, CloudOff } from 'lucide-react';

type Team = { id: string; name: string; members: string[] };
type GameAccount = { id: string; name: string; teams: Team[]; createdAt: string };
type CloudAccount = { id: string; user_id: string; name: string; created_at: string };
const TEAMS_KEY = 'pathbound-local-teams-v1';
const readTeams = (): Record<string, Team[]> => { try { return JSON.parse(localStorage.getItem(TEAMS_KEY) || '{}'); } catch { return {}; } };
type View = 'overview' | 'studio' | 'characters' | 'cones' | 'relics' | 'teams' | 'suggested' | 'builds' | 'roadmap';
const STORE_KEY = 'pathbound-v2-prototype-v1';
const makeId = () => crypto.randomUUID();
const safeAccounts = (value: unknown): GameAccount[] => {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is GameAccount => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.teams) && x.teams.every((t: unknown) => !!t && typeof t === 'object' && typeof (t as Team).name === 'string' && Array.isArray((t as Team).members))).map(x => ({...x,teams:x.teams.map(t=>({...t,id:t.id || makeId(),members:t.members.filter(m=>typeof m==='string')}))}));
};
const navigation: {id: View; label: string; icon: typeof Orbit}[] = [
  {id:'overview',label:'Account Overview',icon:LayoutDashboard},
  {id:'studio',label:'Build Studio',icon:Orbit},
  {id:'characters',label:'Characters',icon:Layers},
  {id:'cones',label:'Light Cones',icon:BookOpen},
  {id:'relics',label:'Relic Inventory',icon:SlidersHorizontal},
  {id:'teams',label:'Teams',icon:Users},
  {id:'suggested',label:'Suggested Builds',icon:BookOpen},
  {id:'builds',label:'My Builds',icon:SlidersHorizontal},
  {id:'roadmap',label:'Roadmap',icon:Map},
];
export default function App() {
  const [session,setSession] = useState<Session | null>(null);
  const [authReady,setAuthReady] = useState(false);
  const [accounts,setAccounts] = useState<GameAccount[]>([]);
  const [loading,setLoading] = useState(false);
  const [view,setView] = useState<View>('studio');
  const [selected,setSelected] = useState('');
  const [importText,setImportText] = useState('');
  const [importOpen,setImportOpen] = useState(false);
  const [importError,setImportError] = useState('');
  const [pendingImport,setPendingImport] = useState<GameAccount[]>([]);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [legacyAccounts] = useState<GameAccount[]>(() => {
    try { return safeAccounts(JSON.parse(localStorage.getItem(STORE_KEY) || '[]')); }
    catch { return []; }
  });
  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    const client = supabase;
    client.auth.getSession().then(({data}) => {
      setSession(data.session); setAuthReady(true);
    }).catch(()=>setAuthReady(true));
    const {data: {subscription}} = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session || !supabase) { setAccounts([]); setSelected(''); return; }
    let cancelled = false;
    const client = supabase;
    const load = async () => {
      setLoading(true); setError('');
      const {data, error: requestError} = await client.from('game_accounts').select('id,user_id,name,created_at').order('created_at');
      if (cancelled) return;
      if (requestError) setError('Could not load game accounts: ' + requestError.message);
      else {
        const local = readTeams();
        setAccounts(((data || []) as CloudAccount[]).map(a => ({
          id:a.id, name:a.name, teams:local[a.id] || [], createdAt:a.created_at
        })));
      }
      setLoading(false);
    };
    void load();
    return ()=>{ cancelled=true; };
  }, [session?.user.id]);
  useEffect(() => {
    if (accounts.length && !accounts.some(a => a.id === selected)) setSelected(accounts[0].id);
    if (!accounts.length) setSelected('');
  }, [accounts,selected]);
  const active = useMemo(()=>accounts.find(a=>a.id===selected),[accounts,selected]);
  const persistLocalTeams = (next: GameAccount[]) => {
    const saved = readTeams();
    next.forEach(a => { saved[a.id] = a.teams; });
    localStorage.setItem(TEAMS_KEY,JSON.stringify(saved));
    setAccounts(next);
  };
  const addCloudAccount = async (name: string): Promise<GameAccount | null> => {
    if (!supabase || !session) return null;
    const {data,error:requestError} = await supabase.from('game_accounts')
      .insert({name,user_id:session.user.id}).select('id,name,created_at').single();
    if (requestError) { setError('Could not create account: '+requestError.message); return null; }
    const a: GameAccount = {id:data.id,name:data.name,teams:[],createdAt:data.created_at};
    setAccounts(old=>[...old,a]);
    return a;
  };
  const addAccount = async () => {
    const name=window.prompt('Name this game account (e.g. Nihility, Hunt, Destruction)')?.trim();
    if(!name)return;
    if(name.length>80){setError('Account name must be 80 characters or fewer.');return;}
    setBusy(true); setError('');
    const a=await addCloudAccount(name);
    if(a){setSelected(a.id);setNotice('Game account saved to Supabase.');}
    setBusy(false);
  };
  const renameAccount = async (a:GameAccount) => {
    const name=window.prompt('Rename game account',a.name)?.trim();
    if(!name || name===a.name)return;
    if(name.length>80){setError('Account name must be 80 characters or fewer.');return;}
    if(!supabase)return;
    setError('');
    const {error:requestError} = await supabase.from('game_accounts').update({name}).eq('id',a.id);
    if(requestError){setError('Could not rename account: '+requestError.message);return;}
    setAccounts(old=>old.map(x=>x.id===a.id?{...x,name}:x));
  };
  const addTeam=()=>{if(!active)return;const name=window.prompt('Team name')?.trim();if(!name)return;
    persistLocalTeams(accounts.map(a=>a.id!==active.id?a:{...a,teams:[...a.teams,{id:makeId(),name,members:[]}]}));
    setNotice('Team preset saved locally on this device. Cloud sync for teams is coming next.');
  };
  const duplicateTeam=(team:Team)=>{if(!active)return;
    persistLocalTeams(accounts.map(a=>a.id!==active.id?a:{...a,teams:[...a.teams,{...team,id:makeId(),name:team.name+' (copy)',members:[...team.members]}]}));
    setNotice('Team composition duplicated locally; no relic inventory was copied.');
  };
  const deleteTeam=(team:Team)=>{if(!active||!window.confirm('Delete this team preset?'))return;
    persistLocalTeams(accounts.map(a=>a.id!==active.id?a:{...a,teams:a.teams.filter(t=>t.id!==team.id)}));
  };
  const exportAccounts=()=>{const payload={format:'pathbound-account-export',version:1,accounts};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);const link=document.createElement('a');
    link.href=url;link.download='pathbound-account-backup.json';link.click();URL.revokeObjectURL(url);
  };
  const stageImport=()=>{try {const p=JSON.parse(importText);
    if(p?.format!=='pathbound-account-export'||p.version!==1) throw Error('Unsupported format or version');
    const next=safeAccounts(p.accounts);
    if(!next.length)throw Error('No valid game accounts in file');
    setPendingImport(next);setImportError('');
  }catch(err){setImportError(err instanceof Error?err.message:'Could not read import');setPendingImport([]);}};
  const confirmImport=async()=> {
    if(!supabase || busy || !pendingImport.length)return;
    setBusy(true);setError('');
    const created: GameAccount[]=[];
    for(const item of pendingImport){
      const a=await addCloudAccount(accounts.some(o=>o.name===item.name)||created.some(o=>o.name===item.name)?item.name+' (imported)':item.name);
      if(!a)break;
      created.push({...a,teams:item.teams.map(t=>({...t,id:makeId()}))});
    }
    if(created.length){
      const saved=readTeams();
      created.forEach(a=>{saved[a.id]=a.teams});
      localStorage.setItem(TEAMS_KEY,JSON.stringify(saved));
      setAccounts(old=>old.map(a=>created.find(c=>c.id===a.id)||a));
    }
    if(created.length===pendingImport.length){setPendingImport([]);setImportText('');setImportOpen(false);}
    setNotice('Imported '+created.length+' game account(s) to Supabase. Team presets remain local on this device.');
    setBusy(false);
  };
  const importLegacy = () => {
    setImportText(JSON.stringify({format:'pathbound-account-export',version:1,accounts:legacyAccounts},null,2));
    setPendingImport(legacyAccounts);setImportOpen(true);
    setNotice('Review your original browser-local accounts, then confirm to copy them into Supabase.');
  };
  if (!authReady) return <div className="auth-page"><p>Loading PATHBOUND…</p></div>;
  if (!session) return <Auth/>;
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><Orbit size={30}/><div><strong>PATHBOUND</strong><small>BUILD PLANNER / COMBAT DEVELOPMENT</small></div></div>
      <div className="account-pick"><label>GAME ACCOUNT</label><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select an account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className="ghost full" onClick={addAccount} disabled={busy}><Plus size={16}/> Add Game Account</button></div>
      <nav>{navigation.map(n=><button className={view===n.id?'nav active':'nav'} onClick={()=>setView(n.id)} key={n.id}><n.icon size={18}/>{n.label}</button>)}</nav>
      <div className="sidebar-footer"><Check size={16}/> <div>Private cloud data · Phase 6D<br/><small className="sidebar-build">Build: {import.meta.env.VITE_BUILD_SHA?.slice(0,7)||'local'}{import.meta.env.VITE_BUILD_DATE?' · '+import.meta.env.VITE_BUILD_DATE:''}</small></div></div>
    </aside>
    <main>
      <header><div><span className="eyebrow">PATHBOUND / {view.replace('-',' ').toUpperCase()}</span><h1>{navigation.find(n=>n.id===view)?.label}</h1></div><div className="session-actions"><span className="status">{session.user.email}</span><button className="ghost" onClick={()=>void supabase?.auth.signOut()}>Sign out</button></div></header>
      {view==='studio'&&<div className="alert"><Check size={18}/><span><b>Phase 6 — Roster-wide calculations:</b> Build Studio contains the currently supported combat and damage previews. The Game Library shows calculation coverage; unsupported abilities are not treated as fully simulated.</span></div>}
      {error&&<div className="alert error" role="alert">{error}<button className="ghost" onClick={()=>setError('')}>Dismiss</button></div>}
      {notice&&<div className="notice"><Check size={16}/>{notice}<button onClick={()=>setNotice('')} aria-label="Dismiss"><X size={14}/></button></div>}
      {view==='overview' && <section><div className="section-title"><div><h2>My Game Accounts</h2><p>Each game account will have independent characters, relics, builds and teams.</p></div><button className="primary" disabled={busy} onClick={addAccount}><Plus size={17}/> Add Game Account</button></div>
        {loading?<div className="empty">Loading your game accounts…</div>:accounts.length===0?<div className="empty"><Layers size={40}/><h3>No game accounts yet</h3><p>Your original HSR game accounts will be imported privately in Phase 4. You don't need to recreate them manually.</p></div>:<div className="account-grid">{accounts.map(a=><article className="panel" key={a.id}><div className="panel-top"><span className="account-avatar"><Orbit/></span><button className="ghost" title="Rename account" onClick={()=>renameAccount(a)}><Pencil size={16}/></button></div><h3>{a.name}</h3><p>Private cloud account · Phase 3 management ready</p><button className="ghost" onClick={()=>{setSelected(a.id);setView('teams');}}>Manage teams →</button></article>)}</div>}
        <div className="tool-row">{legacyAccounts.length>0&&<button className="ghost" onClick={importLegacy}><Upload size={16}/> Migrate old browser accounts</button>}<button className="ghost" onClick={exportAccounts}><Download size={16}/> Export account backup</button><button className="ghost" onClick={()=>setImportOpen(v=>!v)}><Upload size={16}/> Import Account</button></div>
        {importOpen&&<div className="panel"><h3>Import account profiles</h3><p>Paste a PATHBOUND JSON backup. Imports create new cloud game accounts and never overwrite existing ones; team presets are saved locally until team syncing is available.</p><textarea rows={6} value={importText} onChange={e=>{setImportText(e.target.value);setPendingImport([]);}} placeholder='Paste exported Pathbound JSON here'/><div className="tool-row"><button className="ghost" onClick={stageImport}>Preview import</button>{pendingImport.length>0&&<button className="primary" disabled={busy} onClick={()=>void confirmImport()}>Confirm import of {pendingImport.length} account(s)</button>}</div>{pendingImport.length>0&&<p>Accounts to add: {pendingImport.map(a=>a.name).join(', ')}</p>}{importError&&<p className="error">{importError}</p>}</div>}
      </section>}
      {view==='studio'&&(active&&session?<BuildStudio key={active.id} userId={session.user.id} accountId={active.id} onManage={setView}/>:<div className="empty"><h3>No game account selected</h3><p>Your existing accounts will be imported in Phase 4. Build Studio will become your visual character and equipment workspace.</p></div>)}
      {view==='suggested'&&<section className="panel">
        <div className="section-title"><div><h2>Suggested Builds</h2><p>Personalized recommendations for characters in your selected game account.</p></div></div>
        {!active?<div className="empty"><h3>Select a game account</h3><p>Suggested Builds will use the roster, relics and Light Cones owned by that account.</p></div>:<>
          <p><b>Retained feature — recommendation engine in development.</b> This remains a dedicated destination, separate from My Builds and Build Studio. We are completing the Phase 6 character, Light Cone and combat calculations that will make its recommendations trustworthy.</p>
          <div className="account-grid">
            <article className="panel"><h3>Suggested equipment</h3><p>Recommend relic sets, main stats, substats and compatible Light Cones for your owned characters.</p></article>
            <article className="panel"><h3>Account-aware recommendations</h3><p>Use only the characters, inventory, Eidolons, traces and teams in <b>{active.name}</b>.</p></article>
            <article className="panel"><h3>Compare with My Builds</h3><p>Show changes against your saved builds, including stat and damage tradeoffs once validated.</p></article>
          </div>
          <div className="tool-row"><button className="primary" onClick={()=>setView('studio')}><Orbit size={16}/> Open Build Studio</button><button className="ghost" onClick={()=>setView('builds')}>View My Builds</button></div>
          <p className="status">No automated recommendations are generated yet. PATHBOUND will not invent DPS rankings or silently omit unsupported combat effects.</p>
        </>}
      </section>}

      {view!=='overview'&&view!=='studio'&&view!=='suggested'&&(active&&session?
        <DataManager key={active.id+'-'+view} userId={session.user.id} accountId={active.id}
          table={view==='characters'?'characters':view==='cones'?'light_cones':view==='relics'?'relics':
            view==='teams'?'teams':view==='builds'?'character_builds':'roadmap_tasks'}/>:
        <div className="empty"><h3>No game account selected</h3><p>Existing HSR accounts will be added through the private HTML migration in Phase 4.</p></div>)}
      <footer>PATHBOUND · Phase 6 full-roster calculation development · Not affiliated with HoYoverse</footer>
    </main>
  </div>;
}
