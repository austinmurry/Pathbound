import {useMemo,useState} from 'react';
import {BookOpen,Search,X,ShieldAlert,CheckCircle2} from 'lucide-react';
import {GAME_ART_ROOT,GAME_DATA_VERSION,GAME_DATA_INDEXED_DATE,type GameData} from './hsrStats';
import {propertyEffects,isStatTrace} from './hsrEffects';
import {TEAM_ABILITIES} from './teamBuffs';
import {MECHANIC_TEMPLATES} from './mechanicSequences';
import {HIT_PROFILES} from './hitProfiles';
import {COMBAT_RULES} from './effectRules';
import {auditCatalogueCoverage} from './coverageAudit';
import {gamePathLabel,gameElementLabel,validateGameData} from './gameDataIntegrity';
import {COVERAGE_LABEL,skillCoverage,eidolonCoverage,traceCoverage,lightConeCoverage} from './hsrCoverage';

type Props={data:GameData;onClose:()=>void;onAddCharacter?:(id:string)=>void;onAddCone?:(id:string)=>void;ownedCharacterNames?:string[];ownedCharacterIds?:string[];busy?:boolean};
const sim=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,'');
const displayName=(c:{id:string;name:string;path?:string;element?:string})=>c.name.includes('{')?`Trailblazer · ${gamePathLabel(c.path)} / ${gameElementLabel(c.element)} (${c.id})`:c.name;
const numeric=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
const formatted=(type:string,value:number)=>type==='SpeedDelta'?numeric(value):numeric(value*100)+'%';
function propertyList(properties:{type:string;value:number}[]|undefined){
  if(!properties?.length)return <span className="catalogue-muted">No static stat properties encoded. Other described effects may still apply in combat.</span>;
  const recognized=propertyEffects(properties,'Catalogue');
  return <div className="catalogue-property-list">{properties.map((p,i)=><span key={i}>{p.type.replace(/([a-z])([A-Z])/g,'$1 $2')} <b>+{formatted(p.type,p.value)}</b>{!recognized.some(x=>Math.abs(x.value-(p.type==='SpeedDelta'?p.value:p.value*100))<0.0001)?' · not yet simulated':''}</span>)}</div>;
}
function coefficientList(params:number[]|undefined){
  if(!params?.length)return null;
  return <div className="catalogue-coefficients">{params.map((p,i)=><span key={i}>#{i+1}: <b>{numeric(p)}</b></span>)}</div>;
}
function rate(data:GameData){
  const chars=Object.values(data.characters),cones=Object.values(data.light_cones);
  const allSkills=chars.flatMap(c=>c.skills||[]);
  const allRanks=chars.flatMap(c=>c.ranks||[]);
  const allTrees=chars.flatMap(c=>c.skill_trees||[]);
  return {characters:chars.length,cones:cones.length,skills:allSkills.length,ranks:allRanks.length,traces:allTrees.length,
    missingSkills:allSkills.filter(id=>!data.character_skills[id]).length,
    missingRanks:allRanks.filter(id=>!data.character_ranks[id]).length,
    missingTraces:allTrees.filter(id=>!data.character_skill_trees[id]).length,
    missingCones:cones.filter(c=>!data.light_cone_ranks[c.id]).length,
    automaticTeammates:new Set(TEAM_ABILITIES.map(x=>x.characterId)).size,
    mappedTeammateAbilities:TEAM_ABILITIES.length,
    mappedSequenceActions:MECHANIC_TEMPLATES.length,
    sequenceCharacters:new Set(MECHANIC_TEMPLATES.map(x=>x.characterId)).size
  };
}
export default function HsrCatalogue({data,onClose,onAddCharacter,onAddCone,ownedCharacterNames=[],ownedCharacterIds=[],busy=false}:Props){
  const [tab,setTab]=useState<'characters'|'cones'|'coverage'>('characters');
  const [search,setSearch]=useState('');
  const [selectedChar,setSelectedChar]=useState('');
  const [selectedCone,setSelectedCone]=useState('');
  const [coneRank,setConeRank]=useState(1);
  const [skillLevel,setSkillLevel]=useState(10);
  const metrics=useMemo(()=>rate(data),[data]);
  const integrity=useMemo(()=>validateGameData(data),[data]);
  const audit=useMemo(()=>auditCatalogueCoverage(data,{
    skillIds:new Set([...TEAM_ABILITIES.map(x=>x.skillId),...MECHANIC_TEMPLATES.map(x=>x.skillId),...HIT_PROFILES.map(x=>x.skillId)]),
    eidolonIds:new Set(data.characters['1505']?.ranks?.[1]?[data.characters['1505'].ranks![1]]:[]),
    conditionalConeIds:new Set(COMBAT_RULES.filter(x=>x.source==='light_cone').map(x=>x.sourceId)),
    conditionalSetIds:new Set(COMBAT_RULES.filter(x=>x.source==='relic').map(x=>x.sourceId))
  }),[data]);
  const chars=useMemo(()=>Object.values(data.characters).filter(c=>[c.name,c.id,gamePathLabel(c.path),gameElementLabel(c.element)].some(v=>sim(v).includes(sim(search)))).sort((a,b)=>displayName(a).localeCompare(displayName(b))||a.id.localeCompare(b.id)),[data,search]);
  const cones=useMemo(()=>Object.values(data.light_cones).filter(c=>sim(c.name).includes(sim(search))).sort((a,b)=>a.name.localeCompare(b.name)),[data,search]);
  const character=chars.find(c=>c.id===selectedChar)||chars[0];
  const cone=cones.find(c=>c.id===selectedCone)||cones[0];
  const ranks=character?.ranks?.map(id=>data.character_ranks[id]).filter((v):v is NonNullable<typeof v>=>!!v)||[];
  const skills=character?.skills?.map(id=>data.character_skills[id]).filter((v):v is NonNullable<typeof v>=>!!v)||[];
  const trees=character?.skill_trees?.map(id=>data.character_skill_trees[id]).filter((v):v is NonNullable<typeof v>=>!!v)||[];
  const rank=cone&&data.light_cone_ranks[cone.id];
  const visibleSkillLevel=(n:number)=>Math.max(1,Math.min(skillLevel,n||1));
  return <section className="catalogue" aria-label="HSR game-data library">
    <header className="catalogue-header"><div><p>PATHBOUND · SHARED GAME DATA</p><h3><BookOpen size={21}/> HSR Character & Light Cone Library</h3></div><button className="ghost" onClick={onClose}><X size={16}/> Close</button></header>
    <p className="catalogue-help">Browse the entire pinned game catalogue, including character skills, all six Eidolons, trace nodes and Light Cone superimposition effects. <b>Catalogue data is not the same as simulated combat coverage.</b></p>
    <nav className="catalogue-tabs">
      <button className={tab==='characters'?'active':''} onClick={()=>{setTab('characters');setSearch('');}}>Characters ({metrics.characters})</button>
      <button className={tab==='cones'?'active':''} onClick={()=>{setTab('cones');setSearch('');}}>Light Cones ({metrics.cones})</button>
      <button className={tab==='coverage'?'active':''} onClick={()=>setTab('coverage')}>Calculation coverage</button>
    </nav>
    {tab!=='coverage'&&<label className="catalogue-search"><Search size={15}/><input placeholder={'Search '+(tab==='characters'?'characters':'Light Cones')} value={search} onChange={e=>setSearch(e.target.value)}/></label>}
    {tab==='characters'&&<div className="catalogue-split">
      <div className="catalogue-index">{chars.map(c=><button className={character?.id===c.id?'active':''} key={c.id} onClick={()=>{setSelectedChar(c.id);setSkillLevel(10);}}>{c.icon&&<img src={GAME_ART_ROOT+c.icon} alt=""/>}<span>{displayName(c)}<small>{gamePathLabel(c.path)} · {gameElementLabel(c.element)}</small></span></button>)}</div>
      <div className="catalogue-detail">{character?<><h4>{displayName(character)}</h4>{onAddCharacter&&<button className="catalogue-add" disabled={busy||ownedCharacterIds.includes(character.id)||(!character.name.includes('{')&&ownedCharacterNames.some(n=>sim(n)===sim(character.name)))} onClick={()=>onAddCharacter(character.id)}>{ownedCharacterIds.includes(character.id)||(!character.name.includes('{')&&ownedCharacterNames.some(n=>sim(n)===sim(character.name)))?'Already in this account':'Add character to this account'}</button>}<p>{gamePathLabel(character.path)} · {gameElementLabel(character.element)} · {character.rarity}-star · ID {character.id}</p>
        <h5>Abilities & skill scaling</h5>
        <label className="catalogue-level">View ability level <input type="number" min={1} max={15} value={skillLevel} onChange={e=>setSkillLevel(Math.max(1,Math.min(15,Number(e.target.value)||1)))}/></label>
        {skills.map(x=><article key={x.id}><strong>{x.name}</strong><small>{x.type_text||'Ability'} · {x.id} · {COVERAGE_LABEL[skillCoverage(x.id)]}</small><p>{x.desc||x.simple_desc||'No description available in catalogue.'}</p>{coefficientList(x.params?.[visibleSkillLevel(x.params.length)-1])}<small>Coefficients are shown in raw game-data units. Ability text tokens refer to the numbered coefficients.</small></article>)}
        <h5>All six Eidolons</h5>
        {ranks.map(x=><article key={x.id}><strong>E{x.rank} · {x.name}</strong><p>{x.desc}</p><small>{COVERAGE_LABEL[eidolonCoverage(character.id,x.rank)]}. {character.id==='1505'&&x.rank===2?'Permanent CRIT DMG is calculated; other effects require verified rules.':'Full damage and combat mechanics are not assumed.'}</small></article>)}
        <h5>All trace nodes ({trees.length})</h5>
        {trees.map(x=><article key={x.id}><strong>{x.name||'Ability upgrade trace'}</strong><small>Node {x.id} · Max rank {x.max_level??'unknown'} · {isStatTrace(x)?'Static stat node':'Ability/major trace'} · {COVERAGE_LABEL[traceCoverage(isStatTrace(x),x.id)]}</small><p>{x.desc||'Unlocked trace details / upgrades are listed in the source catalogue.'}</p>{propertyList(x.levels?.[0]?.properties)}</article>)}
      </>:<p>No matching character found.</p>}</div>
    </div>}
    {tab==='cones'&&<div className="catalogue-split">
      <div className="catalogue-index">{cones.map(c=><button className={cone?.id===c.id?'active':''} key={c.id} onClick={()=>{setSelectedCone(c.id);setConeRank(1);}}>{c.icon&&<img src={GAME_ART_ROOT+c.icon} alt=""/>}<span>{c.name}<small>{gamePathLabel(c.path)} · {c.rarity}-star</small></span></button>)}</div>
      <div className="catalogue-detail">{cone?<><h4>{cone.name}</h4>{onAddCone&&<button className="catalogue-add" disabled={busy} onClick={()=>onAddCone(cone.id)}>Add Light Cone to inventory</button>}<p>{gamePathLabel(cone.path)} · {cone.rarity}-star · ID {cone.id}</p>
        <label className="catalogue-level">Superimposition <select value={coneRank} onChange={e=>setConeRank(Number(e.target.value))}>{[1,2,3,4,5].map(x=><option key={x} value={x}>S{x}</option>)}</select></label>
        <article><strong>{rank?.skill||'Passive'}</strong><p>{rank?.desc||'No passive description found in this game-data revision.'}</p>
          {coefficientList(rank?.params?.[coneRank-1])}
          <h5>Encoded static properties at S{coneRank}</h5><small>{COVERAGE_LABEL[lightConeCoverage(cone.id,rank?.properties)]}</small>{propertyList(rank?.properties?.[coneRank-1])}
          <small>{['21003','24001'].includes(cone.id)?'Some conditional effects supported by Combat Scenario controls. ':'Conditional combat effects are not generally simulated. '}Static properties are applied only when eligible and known. Unrecognized mechanics require explicit rules.</small>
        </article>
      </>:<p>No matching Light Cone found.</p>}</div>
    </div>}
    {tab==='coverage'&&<div className="catalogue-coverage">
      <h4>Catalogue inventory</h4>
      <div className="catalogue-metrics">
        {[
          ['Characters',metrics.characters],['Light Cones',metrics.cones],['Character skill references',metrics.skills],
          ['Eidolon references',metrics.ranks],['Trace references',metrics.traces]
        ].map(([name,count])=><div key={name}><strong>{count}</strong><span>{name}</span></div>)}
      </div>
      <h4>Measured effect-coverage baseline</h4>
      <div className="catalogue-metrics">
        <div><strong>{audit.namedCharacters}</strong><span>Named roster entries</span></div>
        <div><strong>{audit.trailblazerVariants}</strong><span>Trailblazer IDs requiring individual support</span></div>
        <div><strong>{audit.mappedSkillReferences}/{audit.skillReferences}</strong><span>Ability references with any mapped calculation rule</span></div>
        <div><strong>{audit.mappedEidolonReferences}/{audit.eidolonReferences}</strong><span>Eidolon references with any verified calculation rule</span></div>
        <div><strong>{audit.conditionalConeEntries}/{audit.lightCones}</strong><span>Light Cones with a conditional combat-rule definition</span></div>
        <div><strong>{audit.fullySimulatedCharacters}</strong><span>Full kits independently validated end-to-end</span></div>
      </div>
      <p>“Mapped” means one or more specific calculations exist, <b>not</b> that the ability, Light Cone, or character is fully simulated. Static property mapping and standalone single-hit assumptions are tracked separately from complete combat coverage.</p>
      <details className="catalogue-coverage-matrix">
        <summary>Inspect all {audit.snapshotCharacters} character entries and implementation gaps</summary>
        <div className="catalogue-coverage-matrix-scroll">
          <table><thead><tr><th>Character/form</th><th>Abilities mapped</th><th>Eidolons mapped</th><th>Full kit</th></tr></thead>
          <tbody>{audit.characters.map(entry=><tr key={entry.id}>
            <td>{displayName(entry)} <small>#{entry.id}</small></td>
            <td>{entry.mappedSkills}/{entry.referencedSkills}</td>
            <td>{entry.mappedEidolons}/{entry.referencedEidolons}</td>
            <td>Not verified</td>
          </tr>)}</tbody></table>
        </div>
      </details>
      <h4>Phase 6D — Character kit expansion / shared adapter coverage</h4>
      <div className="catalogue-metrics">
        <div><strong>{audit.conditionalSetEntries}/{audit.relicSets}</strong><span>Relic / planar sets with conditional adapter rules</span></div>
        <div><strong>{COMBAT_RULES.length}</strong><span>Conditional equipment rules</span></div>
        <div><strong>{TEAM_ABILITIES.length}</strong><span>Teammate ability rules</span></div>
        <div><strong>{MECHANIC_TEMPLATES.length}</strong><span>Typed action templates</span></div>
      </div>
      <p>Existing conditional set bonuses resolve by pinned numeric ID. Full kits, automatic rotations and independent numerical validation remain in development.</p>
      {audit.unresolvedConditionalSetIds.length>0&&<p className="alert error">Missing conditional set IDs: {audit.unresolvedConditionalSetIds.join(', ')}.</p>}
      <h4>Phase 6B — Indexed source integrity and freshness</h4>
      <p>Selected indexed snapshot: <b>{GAME_DATA_INDEXED_DATE}</b> · commit <code>{GAME_DATA_VERSION.slice(0,12)}</code>. All nine index files are pinned to the same revision.</p>
      <p>{integrity.safeToUse?'All required character, Light Cone, skill, trace and Eidolon links passed validation.':'Source integrity failed: this catalogue must not be used for combat calculations.'} {integrity.errors.length} errors; {integrity.warnings.length} notices.</p>
      <details className="catalogue-coverage-matrix">
        <summary>Source counts, completeness and known compatibility constraints</summary>
        <div className="catalogue-metrics">
          {Object.entries(integrity.counts).map(([name,count])=><div key={name}><strong>{count}</strong><span>{name.replace(/_/g,' ')}</span></div>)}
        </div>
        {integrity.warnings.map((notice,i)=><p key={i}>{notice.index}{notice.id?' #'+notice.id:''}: {notice.message}</p>)}
        {integrity.errors.map((issue,i)=><p key={'error'+i}>{issue.index}{issue.id?' #'+issue.id:''}: {issue.message}</p>)}
        <p>A newer upstream raw-data revision is not automatically compatible with these indexed records. Updates require a schema-and-ID comparison before changing the pin; see the repository’s game-data audit workflow.</p>
      </details>
      <h4>Source integrity</h4>
      <p><CheckCircle2 size={14}/> Missing referenced skill records: {metrics.missingSkills}; Eidolon records: {metrics.missingRanks}; trace records: {metrics.missingTraces}; Light Cone rank records: {metrics.missingCones}.</p>
      <h4>Calculation coverage (different from catalogue availability)</h4>
      <p><ShieldAlert size={15}/> Automatic teammate buffs currently cover {metrics.automaticTeammates} characters and {metrics.mappedTeammateAbilities} explicitly mapped teammate rules. The new Action Sequences preview offers {metrics.mappedSequenceActions} action templates across {metrics.sequenceCharacters} characters. These templates are specific trigger assumptions, <b>not</b> full character kits or guaranteed rotations.</p>
      <p>Basic stats, static properties, and unlocked stat traces use reusable rules. Active skills, Eidolon mechanics, conditional Light Cone buffs, full character-specific damage effects, probabilistic outcomes, durations, rotations, and stacking still need audited formulas and tests.</p>
      <p>Game-data revision: <code>{GAME_DATA_VERSION.slice(0,12)}</code> (published {GAME_DATA_INDEXED_DATE}). This is not a guaranteed live or release-complete roster.</p>
      <p>Source: <a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noreferrer">StarRailRes game data</a>. Fribbels-level coverage requires a separately verified combat engine, not merely importing descriptions.</p>
    </div>}
  </section>;
}
