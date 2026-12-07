import {useMemo} from 'react';
import {Sparkles,Sword} from 'lucide-react';
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
import type {GameData} from './hsrStats';
import {getMechanicTemplates,buildMechanicSequence,type MechanicSettings,type MechanicId} from './mechanicSequences';
import {evaluateMechanicSequence} from './mechanicSimulator';
import {punchlineMultiplier} from './elationDamage';

type Props={
  characterId:string;
  stats:DamageStat[];
  enemy:DamageScenario;
  skills:GameData['character_skills'];
  traceLevels:unknown;
  effects:DamageEffect[];
  mechanicId:string;
  onSelectMechanic:(id:string)=>void;
  settings:MechanicSettings;
  onSettings:(next:MechanicSettings)=>void;
};
const display=(n:number)=>Math.round(n).toLocaleString();
export default function MechanicsPanel(props:Props){
  const {characterId,stats,enemy,skills,traceLevels,effects,mechanicId,onSelectMechanic,settings,onSettings}=props;
  const available=getMechanicTemplates(characterId);
  const chosen=available.some(x=>x.id===mechanicId)?mechanicId:'';
  const set=<K extends keyof MechanicSettings>(key:K,value:MechanicSettings[K])=>onSettings({...settings,[key]:value});
  const sequence=useMemo(()=>chosen?buildMechanicSequence({
    mechanicId:chosen,characterId,traceLevels,skills,settings
  }):null,[chosen,characterId,traceLevels,skills,settings]);
  const additionalElation=useMemo(()=>{
    if(characterId!=='1505'||!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return 0;
    const lv=Number((traceLevels as Record<string,unknown>)['150504']);
    const rate=skills['150504']?.params?.[lv-1]?.[4];
    const critDmg=stats.find(x=>x.stat==='CRIT DMG')?.value||0;
    return typeof rate==='number'&&Number.isFinite(rate)?rate*critDmg:0;
  },[characterId,traceLevels,skills,stats]);
  const result=useMemo(()=>sequence?evaluateMechanicSequence({
    sequence,stats,enemy,settings,effects,additionalElation
  }):null,[sequence,stats,enemy,settings,effects,additionalElation]);
  const elationMultiplier=punchlineMultiplier(settings.certifiedBanger?settings.certifiedBangerPoints:settings.punchline);
  return <section className="studio-mechanic-engine">
    <div className="studio-card-header"><span><Sword size={16}/> CHARACTER ACTIONS & EFFECT CHAINS</span><span className="studio-honest-tag">Scenario — no automatic rotation</span></div>
    <p>Evaluate a single, explicitly triggered action. Multi-hit attacks show each hit separately; DoT detonations and Elation use their own formulas. Results aren't guaranteed turn-by-turn DPS.</p>
    <label className="studio-special-mode">Supported partial character action
      <select value={chosen} onChange={e=>onSelectMechanic(e.target.value)}>
        <option value="">Choose an action</option>
        {available.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}
      </select>
    </label>
    {!available.length&&<p>No character-specific sequence is verified for this character yet. The generic direct-hit and special-damage previews above remain available.</p>}
    {!!chosen&&<>
      <div className="studio-mechanic-fields">
        <label className="studio-damage-broken">
          <input type="checkbox" checked={settings.enableAbility} onChange={e=>set('enableAbility',e.target.checked)}/>
          Execute this action
        </label>
        {['evanesciaFox'].includes(chosen)&&<label>Accumulated Energy
          <input type="number" min="0" value={settings.energyAccumulated} onChange={e=>set('energyAccumulated',Number(e.target.value))}/>
        </label>}
        {['evanesciaElation','yaoGreatBoon'].includes(chosen)&&<label className="studio-damage-broken">
          <input type="checkbox" checked={settings.certifiedBanger} onChange={e=>set('certifiedBanger',e.target.checked)}/>
          Certified Banger active
        </label>}
        {chosen==='yaoGreatBoon'&&<label className="studio-damage-broken">
          <input type="checkbox" checked={settings.skillPointSpent} onChange={e=>set('skillPointSpent',e.target.checked)}/>
          Triggering ally attack consumed Skill Points
        </label>}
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
        {['ahaUltimate','evanesciaElation','yaoGreatBoon'].includes(chosen)&&<>
          <label>Team Punchline points<input type="number" min="0" value={settings.punchline} onChange={e=>set('punchline',Number(e.target.value))}/></label>
          {['evanesciaElation','yaoGreatBoon'].includes(chosen)&&<label>Certified Banger points<input type="number" min="0" value={settings.certifiedBangerPoints} onChange={e=>set('certifiedBangerPoints',Number(e.target.value))}/></label>}
          <label>Additional Merrymake multiplier bonus (%)<input type="number" value={settings.merrymakeBonus} onChange={e=>set('merrymakeBonus',Number(e.target.value))}/></label>
        </>}
      </div>
      {['ahaUltimate','evanesciaElation','yaoGreatBoon'].includes(chosen)&&
        <div className="studio-mechanic-elation">
          <Sparkles size={15}/> {settings.certifiedBanger?'Certified Banger':'Punchline'} multiplier: <b>{elationMultiplier?.toFixed(4)??'Unavailable'}×</b>.
          {additionalElation>0&&<span> Evanescia's recorded talent adds {additionalElation.toFixed(1)} Elation from CRIT DMG.</span>}
        </div>}
      {result&&<>
        <div className="studio-special-total"><span>Expected damage to inspected enemy</span><strong>{display(result.inspectedTotal)}</strong></div>
        {result.adjacentTotal>0&&<p>Adjacent enemies combined: <strong>{display(result.adjacentTotal)}</strong> (not included in inspected-enemy total).</p>}
        <div className="studio-mechanic-results">
          {result.rows.map((hit,i)=><div key={i}>
            <span><b>{hit.label}</b><small>{hit.kind}{hit.isFollowUp?' · follow-up attack':''} · {hit.count} instance{hit.count!==1?'s':''} · {hit.target}</small></span>
            <strong>{display(hit.average)}</strong>
          </div>)}
          {!result.rows.length&&<p>Nothing triggered. Check the skill level and conditions below.</p>}
        </div>
        {result.notes.map((note,i)=><p key={i} className="studio-calculation-note">{note}</p>)}
      </>}
    </>}
    <p className="studio-calculation-note">Coverage: these are partial single-action templates, not a full simulator. Aha's automatic turns, probabilistic target selection, debuff application chances, independent buff durations, special DoT inheritance and unseen Eidolon changes are not inferred. An ordinary action's expected hits are not guaranteed damage rolls.</p>
  </section>;
}
