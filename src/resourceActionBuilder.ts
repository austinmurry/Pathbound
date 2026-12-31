/** Explicit ledger-to-action adapter. No persisted scenario mutation, inferred
 * spending or scheduler. Resource snapshots are authoritative at each boundary. */
import {buildMechanicSequence,type MechanicSettings,type TeammateProfile} from './mechanicSequences';
import type {TeamResourceState,ResourceActionRequest,AscendedResourceContext} from './elationResources';
import type {GameData} from './hsrStats';
import type {ResourceDispatchOptions,ResourceDispatchProfile} from './resourceReplay';
export function sampleResourceSettings(state:TeamResourceState,unitId:string,settings:MechanicSettings,context?:AscendedResourceContext):MechanicSettings|null{
 const unit=state.units.find(u=>u.id===unitId);
 if(!unit||state.units.filter(u=>u.id===unitId).length!==1||!Number.isFinite(state.punchline)||state.punchline<0||state.punchline>100000||!Object.values(unit.resources).every(v=>Number.isFinite(v)&&v>=0&&v<=100000))return null;
 if(state.ascended&&(!context||context.rank!==state.ascended.rank||context.ahaUnitId!==state.ascended.ahaUnitId||!state.units.some(u=>u.id===context.ahaUnitId&&u.characterId==='1511')))return null;
 const active=!!state.ascended;
 const highest= Math.max(0,...state.units.map(u=>u.resources.banger));
 if(!Number.isFinite(highest)||highest>100000)return null;
 return {...settings,ascendedPath:active,ascendedUltimateReady:active&&state.ascended?.evanesciaReady[unitId]===true,
  partyTrick:active?unit.resources.banger:undefined,bliss:active?state.punchline:undefined,highestPartyTrick:active?highest:undefined,
  certifiedBanger:unit.resources.banger>0,certifiedBangerPoints:unit.resources.banger,punchline:state.punchline,
  energyAccumulated:unit.resources.accumulatedEnergy,hiddenMMR:unit.resources.mmr,fervor:unit.resources.fervor,godmode:unit.control.godmode};
}
export function buildResourceAction(input:{state:TeamResourceState;unitId:string;mechanicId:string;profiles:Readonly<Record<string,TeammateProfile>>;skills:GameData['character_skills'];context?:AscendedResourceContext;request?:ResourceActionRequest;maxEnergy?:number;instantPoints?:number;instantEnemyCount?:number}){
 const {state,unitId,profiles,skills,context,request}=input;
 const profile=profiles[unitId],unit=state.units.find(u=>u.id===unitId);
 if(!profile||profile.id!==unitId||!unit||unit.characterId!==profile.characterId||request&&(request.unitId!==unitId||request.mechanicId!==input.mechanicId))return null;
 const settings=sampleResourceSettings(state,unitId,profile.settings,context);
 if(!settings)return null;
 const sampledProfiles:Record<string,TeammateProfile>={};
 for(const [id,p] of Object.entries(profiles)){
  const linked=state.units.find(u=>u.id===id&&u.characterId===p.characterId);
  const sampled=linked&&p.id===id?sampleResourceSettings(state,id,p.settings,context):null;
  if(sampled)sampledProfiles[id]={...p,settings:sampled};
 }
 // The caster must hold Banger to enable the Talent. Only its scaling
 // uses the team's highest balance, including in ordinary non-Ascended play.
 if(input.mechanicId==='tb8009Skill'||input.mechanicId==='tb8010Skill')
  settings.certifiedBangerPoints=Math.max(...state.units.map(u=>u.resources.banger));
 const elationIds=context?.elationUnitIds;
 const waveEligible=!!state.ascended&&context?.completeRoster===true&&context.waveflairTraceUnits?.includes(unitId)&&elationIds?.length===2&&elationIds.includes(unitId)&&elationIds.includes(context.ahaUnitId);
 const effective={...settings,foxVulnerability:false,enableAbility:true,...(input.instantPoints!==undefined?{punchline:input.instantPoints,instantDamage:0,enemyCount:input.instantEnemyCount??1}:{}),...(input.maxEnergy!==undefined?{maxEnergy:input.maxEnergy}:{}),
  ...(request?.energyAccumulated!==undefined?{energyAccumulated:request.energyAccumulated}:{}),
  ...(request?.fervor!==undefined?{fervor:request.fervor}:{}),
  ...(request?{certifiedBanger:request.certifiedBangerPoints>0,certifiedBangerPoints:request.certifiedBangerPoints}:{}),
  ...(request?.fixedPunchline!==undefined?{punchline:request.fixedPunchline}:{})};
 const sequence=buildMechanicSequence({mechanicId:input.mechanicId,characterId:profile.characterId,traceLevels:profile.traceLevels,skills,settings:effective,
  ascendedRank:state.ascended?.rank??null,majorTraceParams:profile.majorTraceParams,teammateProfiles:sampledProfiles,elationTeamCount:context?.completeRoster?elationIds?.length:undefined,waveflairAscendedTrace:waveEligible});
 if(!sequence)return null;
 // Explicit fixed/threshold overrides from the action builder win. Otherwise
 // snapshot the caster's selected resource pool before subsequent events.
 return {...sequence,events:sequence.events.map(packet=>packet.kind==='elation'?{...packet,pointsOverride:packet.pointsOverride??(packet.usingBanger?effective.certifiedBangerPoints:effective.punchline)}:packet)};
}
export function createRankedResourceDispatcher(input:{profiles:Readonly<Record<string,TeammateProfile>>;dispatchProfiles:Readonly<Record<string,ResourceDispatchProfile>>;skills:GameData['character_skills'];context?:AscendedResourceContext;maxActions?:number;queueMode?:ResourceDispatchOptions['queueMode']}):ResourceDispatchOptions{
 return {profiles:input.dispatchProfiles,maxActions:input.maxActions,queueMode:input.queueMode,buildAction:(request,state)=>buildResourceAction({state,unitId:request.unitId,mechanicId:request.mechanicId,profiles:input.profiles,skills:input.skills,context:input.context,request,maxEnergy:input.dispatchProfiles[request.unitId]?.maxEnergy})?.events??[]};
}
