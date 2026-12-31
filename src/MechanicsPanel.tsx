import {useMemo,useState} from 'react';
import {EMPTY_RESOURCES,resolveResourceBoundary,type ResourceEvent} from './elationResources';
import {Sparkles,Sword} from 'lucide-react';
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
import type {GameData} from './hsrStats';
import {getMechanicTemplates,buildMechanicSequence,type MechanicSettings,type MechanicId,type TeammateProfile} from './mechanicSequences';
import {evaluateMechanicSequence} from './mechanicSimulator';
import {punchlineMultiplier} from './elationDamage';
import {evaluateLootSequence,expectedLootProcs,type LootReward} from './lootSequence';

type Props={
  characterId:string;
  ascendedRank?:1|2|null;
  waveflairAscendedTrace?:boolean;
  stats:DamageStat[];
  enemy:DamageScenario;
  skills:GameData['character_skills'];
  majorTraceParams?:Readonly<Record<string,readonly number[]>>;
  traceLevels:unknown;
  effects:DamageEffect[];
  mechanicId:string;
  onSelectMechanic:(id:string)=>void;
  teammateProfiles?:Readonly<Record<string,TeammateProfile>>;
  elationTeamCount?:number;
  teammateChoices?:{id:string;name:string}[];
  settings:MechanicSettings;
  onSettings:(next:MechanicSettings)=>void;
};
const display=(n:number)=>Math.round(n).toLocaleString();
export default function MechanicsPanel(props:Props){
  const {characterId,stats,enemy,skills,traceLevels,effects,mechanicId,onSelectMechanic,settings,onSettings}=props;
  const [resourceGain,setResourceGain]=useState(0);
  const [resourceBefore,setResourceBefore]=useState(0);
  const [resourceEnergy,setResourceEnergy]=useState(0);
  const [resourceCap,setResourceCap]=useState(240);
  const resourcePreview=useMemo(()=>{
    const id=characterId==='1505'?'150504':characterId==='1513'?'151304':characterId==='1511'?'151104':characterId==='1506'?'150604':'';
    if(!id||!traceLevels||typeof traceLevels!=='object')return null;
    const rank=Number((traceLevels as Record<string,unknown>)[id]);
    const p=Number.isInteger(rank)&&rank>0?skills[id]?.params?.[rank-1]:undefined;
    if(!p)return null;
    const resources={...EMPTY_RESOURCES,banger:settings.certifiedBangerPoints};
    let event:ResourceEvent;
    if(characterId==='1505'){resources.accumulatedEnergy=resourceBefore;resources.energy=resourceEnergy;event={kind:'evanesciaEnergy',unitId:'inspected',amount:resourceGain,maxEnergy:resourceCap,threshold:p[2],exchangeCap:100};}
    else if(characterId==='1513'){resources.fervor=resourceBefore;event={kind:'waveflairAttack',unitId:'inspected',amount:resourceGain,cap:p[3],threshold:p[0],fixedPunchline:p[4]};}
    else if(characterId==='1511'){resources.wishpower=resourceBefore;event={kind:'ahaWishpower',unitId:'inspected',amount:resourceGain,cap:p[7]+p[10],threshold:p[7]};}
    else {resources.mmr=resourceBefore;event={kind:'silverWolfPunchline',unitId:'inspected',amount:resourceGain,cap:p[0]+p[1],threshold:p[0]};}
    const boundary=resolveResourceBoundary([{id:'inspected',characterId,resources}],event);
    const action=boundary.actions[0];
    const next=boundary.units[0]?.resources;
    const actionSettings={...settings,enableAbility:true,energyAccumulated:action?.energyAccumulated??settings.energyAccumulated,fervor:action?.fervor??settings.fervor,certifiedBanger:settings.certifiedBanger,certifiedBangerPoints:action?.certifiedBangerPoints??settings.certifiedBangerPoints};
    const sequence=action?buildMechanicSequence({mechanicId:action.mechanicId,characterId,traceLevels,skills,settings:actionSettings,ascendedRank:props.ascendedRank,waveflairAscendedTrace:props.waveflairAscendedTrace,majorTraceParams:props.majorTraceParams}):null;
    const damage=sequence?evaluateMechanicSequence({sequence,stats,enemy,settings:actionSettings,effects}):null;
    return {boundary,next,damage,threshold:event.threshold};
  },[characterId,traceLevels,skills,settings,resourceGain,resourceBefore,resourceEnergy,resourceCap,props.ascendedRank,props.waveflairAscendedTrace,props.majorTraceParams,stats,enemy,effects]);
  const [lootAttempts,setLootAttempts]=useState(3);
  const [lootRoll,setLootRoll]=useState(0.1);
  const [lootReward,setLootReward]=useState<LootReward>('bean');
  const [lootTotal,setLootTotal]=useState(0);
  const [lootTarget,setLootTarget]=useState('');
  const [lootSP,setLootSP]=useState(5);
  const [lootCap,setLootCap]=useState(5);
  const [lootChance,setLootChance]=useState(100);
  const lootParams=skills['150603']?.params?.[Number((traceLevels as Record<string,unknown>|undefined)?.['150603'])-1];
  const lootPreview=characterId==='1506'&&lootParams?evaluateLootSequence({state:{chance:lootChance/100,skillPoints:lootSP,punchline:settings.punchline},params:lootParams,godmode:!!settings.godmode,banger:settings.certifiedBanger,enemyCount:settings.enemyCount??1,skillPointCap:lootCap,attempts:Array.from({length:Math.max(0,Math.min(100,Math.floor(lootAttempts)||0))},()=>({roll:lootRoll,reward:lootReward,totalDamage:lootTotal,highestHpEnemyId:lootTarget}))}):null;
  const available=getMechanicTemplates(characterId);
  const chosen=available.some(x=>x.id===mechanicId)?mechanicId:'';
  const set=<K extends keyof MechanicSettings>(key:K,value:MechanicSettings[K])=>onSettings({...settings,[key]:value});
  const sequence=useMemo(()=>chosen?buildMechanicSequence({
    mechanicId:chosen,characterId,traceLevels,skills,settings,ascendedRank:props.ascendedRank,waveflairAscendedTrace:props.waveflairAscendedTrace,majorTraceParams:props.majorTraceParams,teammateProfiles:props.teammateProfiles,elationTeamCount:props.elationTeamCount,activeEnemyEffects:effects
  }):null,[chosen,characterId,traceLevels,skills,settings,props.ascendedRank,props.waveflairAscendedTrace,props.majorTraceParams,props.teammateProfiles,props.elationTeamCount,effects]);
  // Combat stats already include the character Talent conversion. Do not add it twice.
  const additionalElation=0;
  const result=useMemo(()=>{
    if(!sequence)return null;
    const lv=Number((traceLevels as Record<string,unknown>|undefined)?.['150220']);
    const vulnerability=chosen==='yaoElationSkill'?skills['150220']?.params?.[lv-1]?.[2]:undefined;
    const actionEffects=typeof vulnerability==='number'&&Number.isFinite(vulnerability)&&!effects.some(e=>e.kind==='vulnerability'&&e.source.includes('Let Thy Fortune Burst in Flames'))?[...effects,{kind:'vulnerability' as const,value:vulnerability*100,source:'Woe’s Whisper',target:'enemy' as const}]:effects;
    return evaluateMechanicSequence({sequence,stats,enemy,settings,effects:actionEffects,additionalElation,attackerProfiles:props.teammateProfiles});
  },[sequence,stats,enemy,settings,effects,additionalElation,chosen,skills,traceLevels,props.teammateProfiles]);
  const automaticAlly=['ahaSkill','yaoGreatBoon','tb8009Ultimate','tb8010Ultimate','pearlElationSkill'].includes(chosen);
  const ally=settings.allyUnitId?props.teammateProfiles?.[settings.allyUnitId]:undefined;
  const usesBanger=['ahaUltimate','ahaBasic','ahaSkill','evanesciaUltimate','evanesciaElation','evanesciaSkill','evanesciaFox','yaoGreatBoon','pearlWave','pearlNight','sw999Basic','sw999Skill','waveflairSkill','waveflairUltimate','tb8009Skill','tb8010Skill','sparxieEnhanced','sparxieUltimate','sw999EnhancedBasic','sw999Loot'].includes(chosen);
  const hasElation=usesBanger||['tb8009Ultimate','tb8010Ultimate'].includes(chosen)||(chosen.endsWith('ElationSkill')&&chosen!=='sw999ElationSkill')||['sw999EnhancedElation','waveflairEnhancedElation','waveflairFervor'].includes(chosen);
  const elationMultiplier=punchlineMultiplier(usesBanger?settings.certifiedBangerPoints:settings.punchline);
  return <section className="studio-mechanic-engine">
    <div className="studio-card-header"><span><Sword size={16}/> CHARACTER ACTIONS & EFFECT CHAINS</span><span className="studio-honest-tag">Scenario — no automatic rotation</span></div>
    <p>Evaluate a single, explicitly triggered action. Multi-hit attacks show each hit separately; DoT detonations and Elation use their own formulas. Results aren't guaranteed turn-by-turn DPS.</p>
    {['1505','1513','1511','1506'].includes(characterId)&&<details className="studio-mechanic-fields"><summary>Resource event preview</summary>
      <p>Evaluate one explicit resource gain from the recorded Talent rank. No live combat state is changed. Automatic damage requests are previewed once; ready Ultimates are not cast automatically.</p>
      <label>Starting {characterId==='1505'?'accumulated Energy':characterId==='1513'?'Fervor':characterId==='1511'?'Wishpower':'Hidden MMR'}<input type="number" min="0" max="100000" value={resourceBefore} onChange={e=>setResourceBefore(Number(e.target.value))}/></label>
      <label>Resource gain<input type="number" min="0" max="100000" value={resourceGain} onChange={e=>setResourceGain(Number(e.target.value))}/></label>
      {characterId==='1505'&&<><label>Current Energy<input type="number" min="0" value={resourceEnergy} onChange={e=>setResourceEnergy(Number(e.target.value))}/></label><label>Actual Max Energy<input type="number" min="1" value={resourceCap} onChange={e=>setResourceCap(Number(e.target.value))}/></label></>}
      {resourcePreview?<><p>Threshold: {resourcePreview.threshold} · {resourcePreview.boundary.warning??(resourcePreview.boundary.signals.map(s=>s.kind).join(', ')||'No threshold crossing')}</p>
        {resourcePreview.next&&<p>After event: {characterId==='1505'?'Energy '+resourcePreview.next.energy+' · accumulated '+resourcePreview.next.accumulatedEnergy+' · Banger '+resourcePreview.next.banger:characterId==='1513'?'Fervor '+resourcePreview.next.fervor:characterId==='1511'?'Wishpower '+resourcePreview.next.wishpower:'Hidden MMR '+resourcePreview.next.mmr}</p>}
        {resourcePreview.damage&&<><p>Triggered action damage: {display(resourcePreview.damage.inspectedTotal)}</p>{resourcePreview.damage.notes.map((n,i)=><small key={i}>{n}</small>)}</>}
      </>:<p>Record the actual Talent level to enable this preview.</p>}
    </details>}
    <label className="studio-special-mode">Supported partial character action
      <select value={chosen} onChange={e=>onSelectMechanic(e.target.value)}>
        <option value="">Choose an action</option>
        {available.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
    </label>
    {!available.length&&<p>No character-specific sequence is verified for this character yet. The generic direct-hit and special-damage previews above remain available.</p>}
    {!!chosen&&<>
      <div className="studio-mechanic-fields">
        {['1501','1502','1503','1505','1506','1511','1513','8009','8010'].includes(characterId)&&<><label className="studio-damage-broken"><input type="checkbox" checked={!!settings.ascendedPath&&!!props.ascendedRank} disabled={!props.ascendedRank} onChange={e=>set('ascendedPath',e.target.checked)}/> Faces of Elation / Ascended Path already active (scenario)</label>
        {<p>{props.ascendedRank?'Automatically uses linked Aha '+(props.ascendedRank===2?'E2–E6 enhanced coefficients':'E0–E1 base coefficients'):'Select a linked team containing Aha with recorded Eidolons. Ascended modifiers unavailable.'} Supported action modifiers only; resource and team effects are not yet automatic.</p>}
        {settings.ascendedPath&&props.ascendedRank&&chosen==='pearlElationSkill'&&<>{(['pearlExtraBanger','pearlExtraPunchline'] as const).map((k,i)=><label key={k}>{['Certified Banger gained at extra-turn start','Punchline gained at extra-turn start'][i]}<input type="number" min="0" value={settings[k]??''} onChange={e=>set(k,e.target.value===''?undefined:Number(e.target.value))}/></label>)}</>}
        {settings.ascendedPath&&props.ascendedRank&&['tb8009Ultimate','tb8010Ultimate'].includes(chosen)&&props.teammateProfiles?.[settings.allyUnitId??'']?.characterId==='1511'&&<><label>Highest ally Party Trick<input type="number" min="0" value={settings.highestPartyTrick??''} onChange={e=>set('highestPartyTrick',e.target.value===''?undefined:Number(e.target.value))}/></label><label>Actual preceding Trailblazer total damage across all enemies<input type="number" min="0" value={settings.tbTotalDamage??''} onChange={e=>set('tbTotalDamage',e.target.value===''?undefined:Number(e.target.value))}/></label><label>Enemies on field<input type="number" min="1" max="5" value={settings.enemyCount??1} onChange={e=>set('enemyCount',Number(e.target.value))}/></label></>}
        {settings.ascendedPath&&chosen==='evanesciaUltimate'&&<label className="studio-damage-broken"><input type="checkbox" checked={settings.ascendedUltimateReady??false} onChange={e=>set('ascendedUltimateReady',e.target.checked)}/> Next Ultimate enhancement already earned from Party Trick</label>}</>}

        <label className="studio-damage-broken">
          <input type="checkbox" checked={settings.enableAbility} onChange={e=>set('enableAbility',e.target.checked)}/>
          Execute this action
        </label>
        {['evanesciaFox'].includes(chosen)&&<label>Accumulated Energy
          <input type="number" min="0" value={settings.energyAccumulated} onChange={e=>set('energyAccumulated',Number(e.target.value))}/>
        </label>}
        {['evanesciaElation','yaoGreatBoon','evanesciaSkill','evanesciaFox','evanesciaUltimate','pearlNight','sw999Basic','sw999Skill','waveflairSkill','waveflairUltimate','tb8009Skill','tb8010Skill','sparxieEnhanced','sparxieUltimate','sw999EnhancedBasic','sw999Loot'].includes(chosen)&&<label className="studio-damage-broken">
          <input type="checkbox" checked={settings.certifiedBanger} onChange={e=>set('certifiedBanger',e.target.checked)}/>
          Certified Banger active
        </label>}
        {automaticAlly&&<label>Teammate profile<select value={settings.allyUnitId??''} onChange={e=>set('allyUnitId',e.target.value||undefined)}><option value="">{chosen==='pearlElationSkill'?'Choose owned teammate':'Manual scenario'}</option>{settings.allyUnitId&&!props.teammateChoices?.some(m=>m.id===settings.allyUnitId)&&<option value={settings.allyUnitId}>Previously selected teammate (unavailable)</option>}{props.teammateChoices?.map(m=><option key={m.id} value={m.id}>{m.name}{props.teammateProfiles?.[m.id]?'':' — incomplete build'}</option>)}</select></label>}
        {automaticAlly&&settings.allyUnitId&&<p>{ally?`${ally.name} · Lv ${ally.level} · ${ally.element} · Elation ${ally.stats.find(s=>s.stat==='Elation')?.value.toFixed(1)??'unavailable'}% · CRIT Rate ${ally.stats.find(s=>s.stat==='CRIT Rate')?.value.toFixed(1)??'unavailable'}% · CRIT DMG ${ally.stats.find(s=>s.stat==='CRIT DMG')?.value.toFixed(1)??'unavailable'}%`:'Profile unavailable: verify the selected team, roster link and progression.'}</p>}
        {chosen==='pearlElationSkill'&&<p>Linked Elation characters: {props.elationTeamCount??'Unavailable — link every team member to a catalogue character'}. Evaluate one next attack; resource timing is not simulated.</p>}
        {['tb8009Ultimate','tb8010Ultimate'].includes(chosen)&&ally&&['1506','1513'].includes(ally.characterId)&&<label>Triggered skill state<select value={settings.allySkillVariant??'regular'} onChange={e=>set('allySkillVariant',e.target.value==='enhanced'?'enhanced':'regular')}><option value="regular">Regular</option><option value="enhanced">Enhanced (explicit active state)</option></select></label>}
        {(!automaticAlly||!settings.allyUnitId)&&['yaoGreatBoon','ahaSkill','tb8009Ultimate','tb8010Ultimate'].includes(chosen)&&<label>Triggering ally / Emanator element<select value={settings.allyElement??''} onChange={e=>set('allyElement',(e.target.value||undefined) as MechanicSettings['allyElement'])}><option value="">Unspecified</option>{['Physical','Fire','Ice','Lightning','Wind','Quantum','Imaginary'].map(x=><option key={x}>{x}</option>)}</select></label>}
        {!settings.allyUnitId&&['yaoGreatBoon','tb8009Ultimate','tb8010Ultimate'].includes(chosen)&&<>{(['allyElation','allyCritRate','allyCritDamage'] as const).map((k,i)=><label key={k}>{['Ally Elation (%)','Ally CRIT Rate (%)','Ally CRIT DMG (%)'][i]}<input type="number" min="0" placeholder="Enter actual ally stat" value={settings[k]??''} onChange={e=>set(k,e.target.value===''?undefined:Number(e.target.value))}/></label>)}</>}
        {chosen==='evanesciaFox'&&props.majorTraceParams?.['1505102']&&<label className="studio-damage-broken"><input type="checkbox" checked={settings.foxVulnerability??false} onChange={e=>set('foxVulnerability',e.target.checked)}/> Master Fox vulnerability already active</label>}
        {!settings.allyUnitId&&['tb8009Ultimate','tb8010Ultimate'].includes(chosen)&&<><label className="studio-damage-broken"><input type="checkbox" checked={settings.allyHasElation??false} onChange={e=>set('allyHasElation',e.target.checked)}/> Selected ally has Elation Skill</label>{settings.allyHasElation&&<><label>Ally skill coefficient per hit (%)<input type="number" min="0" value={settings.allySkillCoefficient??''} onChange={e=>set('allySkillCoefficient',e.target.value===''?undefined:Number(e.target.value))}/></label><label>Hits assigned to inspected enemy<input type="number" min="1" max="100" value={settings.allySkillHits??1} onChange={e=>set('allySkillHits',Number(e.target.value))}/></label></>}</>}
        {chosen==='sparxieEnhanced'&&<label>Engagement Farming instances<input type="number" min="0" max="20" value={settings.farming??0} onChange={e=>set('farming',Number(e.target.value))}/></label>}
        {chosen==='yaoGreatBoon'&&<label className="studio-damage-broken">
          <input type="checkbox" checked={settings.skillPointSpent} onChange={e=>set('skillPointSpent',e.target.checked)}/>
          Triggering ally attack consumed Skill Points
        </label>}
        {['evanesciaSkill','yaoBasic','sparxieEnhanced'].includes(chosen)&&<label>Adjacent enemy count<input type="number" min="0" max="2" value={settings.adjacentTargets} onChange={e=>set('adjacentTargets',Number(e.target.value))}/></label>}
        {['evanesciaUltimate','ahaElationSkill','tb8009ElationSkill','tb8010ElationSkill','sw999EnhancedBasic','sw999Loot'].includes(chosen)&&<label>Enemies on field<input type="number" min="1" max="5" value={settings.enemyCount??1} onChange={e=>set('enemyCount',Number(e.target.value))}/></label>}
        {chosen==='kafkaSkill'&&<><label>Adjacent enemy count<input type="number" min="0" max="2" value={settings.adjacentTargets} onChange={e=>set('adjacentTargets',Number(e.target.value))}/></label><label>Existing post-mitigation DoT tick
          <input type="number" min="0" step="any" value={settings.dotTickDamage} onChange={e=>set('dotTickDamage',Number(e.target.value))}/>
        </label><label>Existing DoT instances to detonate (equal tick assumption)
          <input type="number" min="0" max="20" value={settings.dotCount} onChange={e=>set('dotCount',Number(e.target.value))}/>
        </label></>}
        {chosen==='blackSwanArcana'&&<>
          <label>Arcana stacks (on inspected target)<input type="number" min="1" max="50" value={settings.arcanaStacks} onChange={e=>set('arcanaStacks',Number(e.target.value))}/></label>
          <label>Adjacent enemy count<input type="number" min="0" max="2" value={settings.adjacentTargets} onChange={e=>set('adjacentTargets',Number(e.target.value))}/></label>
          <label className="studio-damage-broken"><input type="checkbox" checked={settings.epiphany} onChange={e=>set('epiphany',e.target.checked)}/> Epiphany prevents Arcana reset</label>
        </>}
        {chosen==='hysilensZone'&&<label>Eligible Zone DoT procs<input type="number" min="0" max="8" value={settings.zoneTriggers} onChange={e=>set('zoneTriggers',Number(e.target.value))}/></label>}
        {chosen==='evanesciaUltimate'&&settings.certifiedBanger&&<label>Actual Max Energy<input type="number" min="0" value={settings.maxEnergy??0} onChange={e=>set('maxEnergy',Number(e.target.value))}/></label>}
        {chosen==='ahaElationSkill'&&<label>Ally non-True DMG during Instant (total)<input type="number" min="0" value={settings.instantDamage??0} onChange={e=>set('instantDamage',Number(e.target.value))}/></label>}
        {chosen==='waveflairEnhancedElation'&&<label>Fervor consumed<input type="number" min="0" max="30" value={settings.fervor??0} onChange={e=>set('fervor',Number(e.target.value))}/></label>}
        {['sw999EnhancedBasic','sw999Loot'].includes(chosen)&&<><label className="studio-damage-broken"><input type="checkbox" checked={settings.godmode??false} onChange={e=>set('godmode',e.target.checked)}/> Godmode active</label>{chosen==='sw999EnhancedBasic'&&<label>Hidden MMR<input type="number" min="0" max={settings.ascendedPath?1059:300} value={settings.hiddenMMR??0} onChange={e=>set('hiddenMMR',Number(e.target.value))}/></label>}</>}
        {chosen==='waveflairFervor'&&<label>Current Fervor<input type="number" min="0" max="30" value={settings.fervor??0} onChange={e=>set('fervor',Number(e.target.value))}/></label>}
        {chosen==='pearlRepellency'&&<><label>Incoming damage<input type="number" min="0" value={settings.incomingDamage??0} onChange={e=>set('incomingDamage',Number(e.target.value))}/></label><label>Certified Banger points<input type="number" min="0" value={settings.certifiedBangerPoints} onChange={e=>set('certifiedBangerPoints',Number(e.target.value))}/></label><label className="studio-damage-broken"><input type="checkbox" checked={settings.lowHp??false} onChange={e=>set('lowHp',e.target.checked)}/> Target at or below HP threshold</label></>}
        {['pearlWave','pearlNight'].includes(chosen)&&<label>Aesthetic Archetype<select value={settings.archetypeUnitId??''} onChange={e=>set('archetypeUnitId',e.target.value||undefined)}>
          <option value="">Manual scenario</option>
          {settings.archetypeUnitId&&!props.teammateProfiles?.[settings.archetypeUnitId]&&<option value={settings.archetypeUnitId}>Unavailable teammate</option>}
          {Object.values(props.teammateProfiles??{}).filter(p=>p.characterId!=='1503').map(p=><option key={p.id} value={p.id}>{p.name} · {p.path}</option>)}
        </select></label>}
        {['pearlWave','pearlNight'].includes(chosen)&&!settings.archetypeUnitId&&<>{(['archetypeElation','allyCritRate','allyCritDamage'] as const).map((k,i)=><label key={k}>{['Archetype Elation (%)','Archetype CRIT Rate (%)','Archetype CRIT DMG (%)'][i]}<input type="number" min="0" value={settings[k]??''} onChange={e=>set(k,e.target.value===''?undefined:Number(e.target.value))}/></label>)}</>}
        {hasElation&&<>
          <label>{usesBanger?'Certified Banger points':'Team Punchline points'}<input type="number" min="0" value={usesBanger?settings.certifiedBangerPoints:settings.punchline} onChange={e=>usesBanger?set('certifiedBangerPoints',Number(e.target.value)):set('punchline',Number(e.target.value))}/></label>
          <label>Additional Merrymake multiplier bonus (%)<input type="number" value={settings.merrymakeBonus} onChange={e=>set('merrymakeBonus',Number(e.target.value))}/></label>
        </>}
      </div>
      {chosen==='sw999Loot'&&<details className="studio-mechanic-fields"><summary>Loot Box sequence preview</summary>
        <p>Explicit hypothetical rolls and reward outcomes, repeated for each paid attempt. No reward odds are assumed. Enable Godmode and Certified Banger above.</p>
        <label>Paid attempts<input type="number" min="0" max="100" value={lootAttempts} onChange={e=>setLootAttempts(Number(e.target.value))}/></label>
        <label>Starting trigger chance (%)<input type="number" min="0" max="100" value={lootChance} onChange={e=>setLootChance(Number(e.target.value))}/></label>
        <button type="button" onClick={()=>setLootChance(100)}>Reset chance (enhanced skill / Godmode entry)</button>
        <label>Starting Skill Points<input type="number" min="0" value={lootSP} onChange={e=>setLootSP(Number(e.target.value))}/></label>
        <label>Skill Point cap<input type="number" min="1" value={lootCap} onChange={e=>setLootCap(Number(e.target.value))}/></label>
        <label>Explicit roll (0 to less than 1)<input type="number" min="0" max=".999999" step=".01" value={lootRoll} onChange={e=>setLootRoll(Number(e.target.value))}/></label>
        <label>Successful reward<select value={lootReward} onChange={e=>setLootReward(e.target.value as LootReward)}><option value="bean">Funky Munch Bean</option><option value="egg">Kaboom Eggsplosion</option><option value="sword">Big Flipping Sword</option></select></label>
        {lootReward==='sword'&&<><label>Total actual post-mitigation Loot Box damage across enemies<input type="number" min="0" value={lootTotal} onChange={e=>setLootTotal(Number(e.target.value))}/></label><label>Highest-HP enemy identity<input value={lootTarget} onChange={e=>setLootTarget(e.target.value)}/></label></>}
        {lootPreview&&<><p>Final chance: {(lootPreview.state.chance*100).toFixed(4)}% · SP {lootPreview.state.skillPoints} · Punchline {lootPreview.state.punchline}</p>
        {lootPreview.rows.map(row=><p key={row.index}>Attempt {row.index+1}: {(row.chance*100).toFixed(4)}% · {row.triggered?row.reward+' · '+(row.trueDamage!==undefined?row.trueDamage+' True DMG':row.skillPointsRecovered!==undefined?'+'+row.skillPointsRecovered+' SP':'+'+row.punchlineGained+' Punchline'):'No proc'}</p>)}
        {lootPreview.warnings.map((w,i)=><p key={i} className="studio-warning">{w}</p>)}
        {settings.godmode&&settings.certifiedBanger&&lootParams&&<p>Expected procs for fixed eligible attempts (ignores SP availability/refunds): {expectedLootProcs(lootAttempts,lootChance/100,lootParams[3])?.toFixed(4)??'Unavailable'}</p>}</>}
      </details>}
      {hasElation&&
        <div className="studio-mechanic-elation">
          <Sparkles size={15}/> {usesBanger?'Certified Banger':'Punchline'} multiplier: <b>{elationMultiplier?.toFixed(4)??'Unavailable'}×</b>.
          
        </div>}
      {result&&<>
        {result.supportResults?.map(item=><div key={item.label} className="studio-special-total"><span>{item.label}</span><strong>{item.label.includes('(%)')?item.value.toFixed(2)+'%':display(item.value)}</strong></div>)}
        <div className="studio-special-total"><span>Expected damage to inspected enemy</span><strong>{display(result.inspectedTotal)}</strong></div>
        {result.adjacentTotal>0&&<p>Adjacent enemies combined: <strong>{display(result.adjacentTotal)}</strong> (not included in inspected-enemy total).</p>}
        <div className="studio-mechanic-results">
          {result.rows.map((hit,i)=><div key={i}>
            <span><b>{hit.label}</b><small>{hit.kind}{hit.isFollowUp?' · follow-up attack':''} · {hit.count} instance{hit.count!==1?'s':''} · {hit.target}</small></span>
            <strong>{display(hit.average)}</strong>
          </div>)}
          {!result.rows.length&&!result.supportResults?.length&&<p>Nothing triggered. Check the skill level and conditions below.</p>}
        </div>
        {result.notes.map((note,i)=><p key={i} className="studio-calculation-note">{note}</p>)}
      </>}
    </>}
    <p className="studio-calculation-note">Coverage: these are partial single-action templates, not a full simulator. Aha's automatic turns, probabilistic target selection, debuff application chances, independent buff durations, special DoT inheritance and unseen Eidolon changes are not inferred. An ordinary action's expected hits are not guaranteed damage rolls.</p>
  </section>;
}
