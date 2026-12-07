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
};
const rounded=(n:number)=>Math.round(n*100)/100;
export function evaluateMechanicSequence(input:{
  sequence:MechanicSequence;stats:DamageStat[];enemy:DamageScenario;
  settings:MechanicSettings;effects?:DamageEffect[];additionalElation?:number;
}):SequenceResult{
  const {sequence,stats,enemy,settings,effects=[]}=input;
  const rows:SequenceHitResult[]=[];
  const notes=[...sequence.notes];
  for(const event of sequence.events){
    const hitEnemy={...enemy,element:event.element,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat,
      multiplier:event.coefficient,defIgnore:enemy.defIgnore+(event.defIgnoreBonus||0)};
    let average:number|null=null,nonCrit:number|null=null,crit:number|null=null;
    if(event.kind==='direct'){
      const result=calculateDirectDamage({stats,scenario:hitEnemy,effects});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
    }else if(event.kind==='dot'){
      const result=calculateSpecialDamage({stats,enemy:hitEnemy,
        scenario:{...DEFAULT_SPECIAL_SCENARIO,kind:'dot',dotElement:event.element,
          attackMultiplier:event.coefficient,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat},effects});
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
      const result=calculateElationDamage({stats,enemy:hitEnemy,effects,settings:{
        points,merrymakeBonus:settings.merrymakeBonus,coefficient:event.coefficient,
        usingBanger:event.usingBanger===true,additionalElation:input.additionalElation||0
      }});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
      else notes.push(event.label+': Elation result unavailable at this character level or with current inputs (Lv80-only baseline).');
    }
    if(average===null||nonCrit===null){notes.push(event.label+': damage omitted because this coefficient is unsupported or invalid.');continue;}
    const target=event.label.includes('each adjacent')?'adjacent':'inspected';
    rows.push({label:event.label,kind:event.kind,count:event.count,
      average:rounded(average*event.count),nonCrit:rounded(nonCrit*event.count),
      crit:crit===null?null:rounded(crit*event.count),element:event.element,
      isFollowUp:event.isFollowUp===true,target});
  }
  return {rows,
    inspectedTotal:rounded(rows.filter(x=>x.target==='inspected').reduce((n,x)=>n+x.average,0)),
    adjacentTotal:rounded(rows.filter(x=>x.target==='adjacent').reduce((n,x)=>n+x.average,0)),
    notes};
}
