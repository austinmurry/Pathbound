/** Bridge the explicit resource ledger to the shared effect replay.
 * No automatic action scheduling; caller chooses order of resource and hit boundaries.
 */
import {advanceTeamResources,type TeamResourceState,type TeamResourceEvent,type ResourceTalent,type ResourceActionRequest,type ResourceSignal} from './elationResources';
import {replayActionEffects,type ReplayStep,type ActiveEffect,type EffectDefinition} from './combatAdapter';
export type ResourceReplayStep=ReplayStep|{kind:'resource';event:TeamResourceEvent};
export function replayResourceEffects(initial:TeamResourceState,steps:readonly ResourceReplayStep[],talents:Readonly<Record<string,ResourceTalent>>,initialEffects:readonly ActiveEffect[]=[]){
 let state=initial;
 const timeline:ReplayStep[]=[],warnings:string[]=[],requests:{step:number;action:ResourceActionRequest}[]=[],signals:{step:number;signal:ResourceSignal}[]=[];
 for(const [index,step] of steps.entries()){
  if(step.kind!=='resource'){
   // Team owner turn-end must use the resource boundary to keep both clocks aligned.
   if(step.kind==='turn'&&step.event==='turn_end'&&state.units.some(u=>u.id===step.unitId)){warnings.push('Use resource turnEnded for allied turn-end boundaries.');continue;}
   timeline.push(step);continue;
  }
  const result=advanceTeamResources(state,step.event,talents);
  state=result.state;
  warnings.push(...result.warnings);
  for(const action of result.actions)requests.push({step:index,action});
  for(const signal of result.signals)signals.push({step:index,signal});
  if(step.event.kind==='turnEnded'&&!result.warnings.length)timeline.push({kind:'turn',event:'turn_end',unitId:step.event.unitId});
  for(const buff of result.buffs){
   if(!state.units.some(u=>u.id===buff.unitId&&u.characterId==='1511')||!Number.isFinite(buff.value)||buff.value<0||!Number.isInteger(buff.turns)||buff.turns<1||buff.turns>1000){warnings.push('Invalid Aha buff request excluded.');continue;}
   const definition:EffectDefinition={id:'151104:punchline-crit',label:'Aha Talent · Punchline CRIT DMG',source:{kind:'character',id:'1511',characterId:'1511',abilityId:'151104'},trigger:'status_applied',recipient:'allies',channel:{kind:'stat',stat:'CRIT DMG'},formula:{kind:'constant',value:buff.value},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:buff.turns,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
   for(const target of state.units)timeline.push({kind:'activate',definition,input:{sourceUnitId:buff.unitId,sourceCharacterId:'1511',targetUnitId:target.id,targetSide:'ally',event:'status_applied'}});
  }
 }
 const replay=replayActionEffects(timeline,initialEffects);
 return {state,timeline,requests,signals,warnings:[...warnings,...replay.diagnostics],replay};
}
