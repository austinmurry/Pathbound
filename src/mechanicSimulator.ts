import {prepareActionPackets,routeDamageModifiers,type ActionDiagnostic} from './combatAdapter';
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
import {calculateDirectDamage} from './damagePreview';
import {calculateSpecialDamage,DEFAULT_SPECIAL_SCENARIO} from './specialDamage';
import {calculateElationDamage} from './elationDamage';
import type {MechanicSequence,MechanicSettings} from './mechanicSequences';
export type SequenceHitResult={
  label:string;kind:string;count:number;average:number;nonCrit:number;crit:number|null;
  element:string;isFollowUp:boolean;target:'inspected'|'adjacent';
};
export type SequenceResult={
  rows:SequenceHitResult[];
  inspectedTotal:number;
  adjacentTotal:number;
  notes:string[];
  diagnostics:ActionDiagnostic[];
};
const rounded=(n:number)=>Math.round(n*100)/100;
export function evaluateMechanicSequence(input:{
  sequence:MechanicSequence;stats:DamageStat[];enemy:DamageScenario;
  settings:MechanicSettings;effects?:DamageEffect[];additionalElation?:number;
}):SequenceResult{
  const {sequence,stats,enemy,settings,effects=[]}=input;
  const rows:SequenceHitResult[]=[];
  const notes=[...sequence.notes];
  const prepared=prepareActionPackets(sequence.events);
  const diagnostics=[...prepared.diagnostics];
  for(const d of diagnostics)notes.push(d.label+': '+d.reason);
  for(const event of prepared.packets){
    const routed=routeDamageModifiers(effects,event);
    const hitEffects=routed.effects;
    notes.push(...routed.warnings);
    const hitEnemy={...enemy,element:event.element,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat,
      multiplier:event.coefficient,defIgnore:enemy.defIgnore+(event.defIgnoreBonus||0)};
    let average:number|null=null,nonCrit:number|null=null,crit:number|null=null;
    if(event.kind==='direct'){
      const result=calculateDirectDamage({stats,scenario:hitEnemy,effects:hitEffects});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
    }else if(event.kind==='dot'){
      const result=calculateSpecialDamage({stats,enemy:hitEnemy,
        scenario:{...DEFAULT_SPECIAL_SCENARIO,kind:'dot',dotElement:event.element,
          attackMultiplier:event.coefficient,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat},effects:hitEffects});
      if(result){average=result.damage;nonCrit=result.damage;}
    }else if(event.kind==='detonation'){
      if(Number.isFinite(settings.dotTickDamage)&&settings.dotTickDamage>=0){
        // An existing DoT's fully mitigated tick is supplied by the user.
        // Do NOT apply enemy DEF/RES a second time when Kafka detonates it.
        average=settings.dotTickDamage*event.coefficient/100;
        nonCrit=average;
      }
    }else if(event.kind==='elation'){
      const points=event.usingBanger?settings.certifiedBangerPoints:settings.punchline;
      const result=calculateElationDamage({stats,enemy:hitEnemy,effects:hitEffects,settings:{
        points,merrymakeBonus:settings.merrymakeBonus,coefficient:event.coefficient,
        usingBanger:event.usingBanger===true,additionalElation:input.additionalElation||0
      }});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
      else notes.push(event.label+': Elation result unavailable at this character level or with current inputs (Lv80-only baseline).');
    }
    if(average===null||nonCrit===null||!Number.isFinite(average)||!Number.isFinite(nonCrit)||(crit!==null&&!Number.isFinite(crit))){
      const reason='Damage unavailable for this coefficient or scenario.';
      diagnostics.push({order:event.order??0,label:event.label,status:'unsupported',reason});notes.push(event.label+': '+reason);continue;
    }
    const target=event.target;
    rows.push({label:event.label,kind:event.kind,count:event.count,
      average:rounded(average*event.count),nonCrit:rounded(nonCrit*event.count),
      crit:crit===null?null:rounded(crit*event.count),element:event.element,
      isFollowUp:event.isFollowUp===true,target});
  }
  return {rows,
    inspectedTotal:rounded(rows.filter(x=>x.target==='inspected').reduce((n,x)=>n+x.average,0)),
    adjacentTotal:rounded(rows.filter(x=>x.target==='adjacent').reduce((n,x)=>n+x.average,0)),
    notes:[...new Set(notes)],diagnostics};
}
