import {prepareActionPackets,routeDamageModifiers,replayActionEffects,type ReplayStep,type ActiveEffect,type ActionDiagnostic,type InstantDamageGroup,type LootDamageGroup} from './combatAdapter';
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
import {calculateDirectDamage} from './damagePreview';
import {calculateSpecialDamage,DEFAULT_SPECIAL_SCENARIO} from './specialDamage';
import {calculateElationDamage} from './elationDamage';
import type {MechanicSequence,MechanicSettings} from './mechanicSequences';
export type SequenceHitResult={
  label:string;kind:string;count:number;average:number;nonCrit:number;crit:number|null;
  element:string;isFollowUp:boolean;attackerId?:string;enemyId?:string;instantId?:string;instantHitIndex?:number;lootId?:string;resolvedDamage?:number;target:'inspected'|'adjacent';
};
export type SequenceResult={
  rows:SequenceHitResult[];
  inspectedTotal:number;
  adjacentTotal:number;
  notes:string[];
  diagnostics:ActionDiagnostic[];
  activeEffects?:ActiveEffect[];
  supportResults?:{label:string;value:number}[];
  enemyTotals?:Record<string,number>;
  derivedDamageEvents?:{id:string;kind:'true';attackerId:string;enemyId:string;damage:number;scope:'instant'|'loot';mode:'expected'|'explicit'}[];
  lootTallies?:{id:string;damage:number;swordDamage:number|null;targetId?:string;complete:boolean;mode:'expected'|'explicit'}[];
  instantTally?:number;
  instantTallies?:{id:string;eligibleDamage:number;sharePerEnemy:number|null;complete:boolean;mode:'expected'|'explicit'}[];
};
const rounded=(n:number)=>Math.round(n*100)/100;
export function evaluateMechanicSequence(input:{
  sequence:MechanicSequence;stats:DamageStat[];enemy:DamageScenario;
  settings:MechanicSettings;effects?:DamageEffect[];additionalElation?:number;
  timeline?:readonly ReplayStep[];initialEffects?:readonly ActiveEffect[];
  baseStats?:DamageStat[];
  attackerProfiles?:Readonly<Record<string,{stats:DamageStat[];baseStats?:DamageStat[];level:number;additionalElation?:number;merrymakeBonus?:number;settings?:Pick<MechanicSettings,'merrymakeBonus'>;damageEffects?:DamageEffect[]}>>;
  enemyProfiles?:Readonly<Record<string,DamageScenario & {resByElement?:Partial<Record<DamageScenario['element'],number>>}>>;
  /** Owned enemy-specific effects are distinct from global scenario effects. */
  enemyEffectsById?:Readonly<Record<string,readonly DamageEffect[]>>;
  /** Pass the resource replay's completeness flag when evaluating that replay. */
  resourceReplayComplete?:boolean;
  instantGroups?:readonly InstantDamageGroup[];
  lootGroups?:readonly LootDamageGroup[];
  /** Explicit crit outcomes in the Loot manifest's enemy order. */
  lootCritOutcomes?:Readonly<Record<string,readonly boolean[]>>;
  /** Optional per-Instant critical outcomes, indexed by zero-based hit identity. */
  instantCritOutcomes?:Readonly<Record<string,readonly boolean[]>>;
}):SequenceResult{
  const {sequence,stats,enemy,settings,effects=[]}=input;
  const rows:SequenceHitResult[]=[];
  const notes=[...sequence.notes];
  const prepared=prepareActionPackets(input.timeline?[]:sequence.events);
  const replay=input.timeline?replayActionEffects(input.timeline,input.initialEffects):null;
  if(replay)notes.push(...replay.diagnostics);
  const packets=replay?replay.hits.map(hit=>({event:hit.packet,active:hit.effects,attackerId:hit.attackerId,enemyId:hit.enemyId,instantEligible:hit.instantEligible,instantId:hit.instantId,instantHitIndex:hit.instantHitIndex,lootId:hit.lootId})):prepared.packets.map(event=>({event,active:[],attackerId:event.attackerUnitId,enemyId:undefined,instantEligible:false,instantId:undefined,instantHitIndex:undefined,lootId:undefined}));
  let instantTally=0;
  const scoped=input.instantGroups!==undefined;
  const totals=new Map<string,number>(),seen=new Map<string,number>(),invalidGroups=new Set<string>();
  const closed=new Set<string>(),finishing=new Set<string>(),lastRow=new Map<string,number>();
  const ahaTargets=new Map<string,Set<string>>();
  let previousInstant:string|undefined;
  const instantTallies:NonNullable<SequenceResult['instantTallies']>=[];
  const groupMap=new Map(input.instantGroups?.map(g=>[g.id,g])??[]);
  if(scoped&&groupMap.size!==input.instantGroups!.length)notes.push('Duplicate Instant manifest identities; shares unavailable.');
  const diagnostics=[...prepared.diagnostics];
  let orphanScopedHit=false;
  const lootMap=new Map(input.lootGroups?.map(g=>[g.id,g])??[]),lootSeen=new Map<string,number>(),lootTotal=new Map<string,number>(),lootLast=new Map<string,number>(),badLoot=new Set<string>();
  let orphanLoot=false;
  const unknownLootOutcomes=Object.keys(input.lootCritOutcomes??{}).some(id=>!lootMap.has(id));
  const lootTallies:NonNullable<SequenceResult['lootTallies']>=[];
  const closedLoot=new Set<string>();let previousLoot:string|undefined;
  const insertions:{after:number;rows:SequenceHitResult[]}[]=[];
  const samePacket=(a:typeof packets[number]['event'],b:typeof packets[number]['event'])=>Object.keys({...a,...b}).every(key=>{
    if(key==='source'){
      if(!a.source||!b.source)return a.source===b.source;
      const x=a.source,y=b.source;
      return Object.keys({...x,...y}).every(k=>x[k as keyof typeof x]===y[k as keyof typeof y]);
    }
    return a[key as keyof typeof a]===b[key as keyof typeof b];
  });
  for(const d of diagnostics)notes.push(d.label+': '+d.reason);
  for(const {event,active,attackerId,enemyId,instantEligible,instantId,instantHitIndex,lootId} of packets){
    const group=instantId?groupMap.get(instantId):undefined;
    const loot=lootId?lootMap.get(lootId):undefined;
    if(previousLoot!==lootId&&previousLoot)closedLoot.add(previousLoot);previousLoot=lootId;
    if(lootId){const i=lootSeen.get(lootId)??0;lootSeen.set(lootId,i+1);const plan=loot?.hitPlan[i];if(!loot)orphanLoot=true;if(!plan||closedLoot.has(lootId)||loot?.unitId!==attackerId||plan.enemyId!==enemyId||!samePacket(plan.packet,event)||instantId||instantEligible===true||event.count!==1||event.kind!=='elation'||event.preMitigatedInput!==undefined||!attackerId||!input.attackerProfiles?.[attackerId]||!enemyId||!input.enemyProfiles?.[enemyId])badLoot.add(lootId);}
    if(previousInstant!==instantId&&previousInstant)closed.add(previousInstant);
    previousInstant=instantId;
    if(instantId){
      const next=seen.get(instantId)??0;
      if(scoped&&(closed.has(instantId)||instantHitIndex!==next||event.count!==1))invalidGroups.add(instantId);
      seen.set(instantId,next+event.count);
      if(scoped&&!group)orphanScopedHit=true;
      if(lootId)invalidGroups.add(instantId);
      if(group){
        const planned=group.hitPlan?.[next];
        if(!planned||planned.attackerId!==attackerId||planned.enemyId!==enemyId||planned.eligible!==instantEligible||!samePacket(planned.packet,event))invalidGroups.add(instantId);
        if(!group.universal&&attackerId===group.ahaUnitId){
          finishing.add(instantId);
          const targets=ahaTargets.get(instantId)??new Set<string>();
          if(!enemyId||targets.has(enemyId)||instantEligible!==false||event.kind!=='elation'||event.preMitigatedInput!==undefined)invalidGroups.add(instantId);
          if(enemyId)targets.add(enemyId);
          ahaTargets.set(instantId,targets);
        }else if(finishing.has(instantId)||instantEligible!==true)invalidGroups.add(instantId);
      }
    }
    if(scoped&&!instantId&&instantEligible===true)orphanScopedHit=true;
    if(scoped&&instantId&&(!group||!enemyId||!group.enemyIds.includes(enemyId)||!attackerId||!input.attackerProfiles?.[attackerId]||!input.enemyProfiles?.[enemyId]))invalidGroups.add(instantId);
    const attacker=attackerId?input.attackerProfiles?.[attackerId]:undefined;
    const selectedEnemyProfile=enemyId?input.enemyProfiles?.[enemyId]:undefined;
    if((attackerId&&!attacker&&(event.attackerUnitId!==undefined||input.attackerProfiles!==undefined))||(enemyId&&input.enemyProfiles&&!selectedEnemyProfile)){
      const reason='Explicit replay profile missing for attacker or enemy.';
      diagnostics.push({order:event.order??0,label:event.label,status:'invalid',reason});notes.push(event.label+': '+reason);continue;
    }
    // Build Studio passes a TeammateProfile with nested settings. The owned
    // evaluator can supply a normalized per-actor override, including zero.
    const merrymakeBonus=attacker?.merrymakeBonus??attacker?.settings?.merrymakeBonus??settings.merrymakeBonus;
    const actorStats=attacker?.stats??stats;
    const actorBase=attacker?attacker.baseStats:input.baseStats;
    if(lootId&&(!['Elation','CRIT Rate','CRIT DMG'].every(stat=>actorStats.filter(s=>s.stat===stat&&Number.isFinite(s.value)).length===1)||actorStats.some(s=>!Number.isFinite(s.value))))badLoot.add(lootId);
    const enemyProfile=selectedEnemyProfile??enemy;
    if(lootId&&(!Number.isInteger(enemyProfile.enemyLevel)||enemyProfile.enemyLevel<1||!Number.isFinite(merrymakeBonus)))badLoot.add(lootId);
    if(group&&(!['Elation','CRIT Rate','CRIT DMG'].every(stat=>actorStats.filter(s=>s.stat===stat&&Number.isFinite(s.value)).length===1)||actorStats.some(s=>!Number.isFinite(s.value))||!Number.isInteger(enemyProfile.enemyLevel)||enemyProfile.enemyLevel<1))invalidGroups.add(group.id);
    const modifiers:DamageEffect[]=attacker?[...effects.filter(e=>e.target==='enemy'),...(attacker.damageEffects??[]).filter(e=>e.target==='self')]:event.manualAllyProfile?effects.filter(e=>e.target==='enemy'):[...effects];
    // Scoped multi-enemy replay must not broadcast inspected-only debuffs.
    if(group&&group.enemyIds.length>1&&effects.some(e=>e.target==='enemy'))invalidGroups.add(group.id);
    if(loot&&loot.hitPlan.length>1&&effects.some(e=>e.target==='enemy'))badLoot.add(loot.id);
    if(enemyId)for(const effect of input.enemyEffectsById?.[enemyId]??[]){
      if(effect.target!=='enemy'){if(group)invalidGroups.add(group.id);if(lootId)badLoot.add(lootId);continue;}
      modifiers.push({...effect,targetId:event.target});
    }
    // Caller-supplied scenario modifiers remain global in legacy preview.
    const amounts=new Map<string,number>();
    for(const effect of active){
      if(effect.status!=='applied')continue;
      const channel=effect.definition.channel;
      if(channel.kind==='damage')modifiers.push({kind:channel.stat,value:effect.value,source:effect.definition.label,target:effect.input.targetSide==='enemy'?'enemy':'self',targetId:event.target});
      else amounts.set(channel.stat,(amounts.get(channel.stat)||0)+effect.value);
    }
    if(group)for(const [stat,value] of amounts){if(value!==0&&!actorStats.some(s=>s.stat===stat||s.stat+'%'===stat))invalidGroups.add(group.id);}
    if(lootId)for(const [stat,value] of amounts)if(value!==0&&!actorStats.some(s=>s.stat===stat||s.stat+'%'===stat))badLoot.add(lootId);
    let hitStats=actorStats.map(s=>{
      const percent=amounts.get(s.stat+'%')||0;
      const flat=amounts.get(s.stat)||0;
      const base=actorBase?.find(b=>b.stat===s.stat)?.value;
      if(percent&&base===undefined){notes.push('Base '+s.stat+' is unavailable; percentage lifecycle buff excluded.');if(instantId)invalidGroups.add(instantId);if(lootId)badLoot.add(lootId);}
      return {...s,value:s.value+flat+(base===undefined?0:base*percent/100)};
    });
    if(event.critRateBonus!==undefined||event.critDamageBonus!==undefined||event.useCasterElationFloor||event.minimumElation!==undefined||event.critRateOverride!==undefined||event.critDamageOverride!==undefined||event.elationOverride!==undefined||event.critOverflowPoints!==undefined){
      const byStat=new Map(hitStats.map(s=>[s.stat,s.value]));
      if(event.useCasterElationFloor)byStat.set('Elation',Math.max(byStat.get('Elation')??0,stats.find(s=>s.stat==='Elation')?.value??0));
      if(event.minimumElation!==undefined)byStat.set('Elation',Math.max(byStat.get('Elation')??0,event.minimumElation));
      if(event.critRateOverride!==undefined)byStat.set('CRIT Rate',event.critRateOverride);
      if(event.critDamageOverride!==undefined)byStat.set('CRIT DMG',event.critDamageOverride);
      if(event.elationOverride!==undefined)byStat.set('Elation',event.elationOverride);
      if(event.critRateBonus!==undefined)byStat.set('CRIT Rate',(byStat.get('CRIT Rate')??0)+event.critRateBonus);
      if(event.critDamageBonus!==undefined)byStat.set('CRIT DMG',(byStat.get('CRIT DMG')??0)+event.critDamageBonus);
      if(event.critOverflowPoints!==undefined&&(event.critPerPoint??0)>0){
        const rate=Math.min(100,Math.max(0,byStat.get('CRIT Rate')??0));
        const needed=(100-rate)/(event.critPerPoint??1);
        const used=Math.min(needed,event.critOverflowPoints);
        byStat.set('CRIT Rate',Math.min(100,rate+used*(event.critPerPoint??0)));
        byStat.set('CRIT DMG',(byStat.get('CRIT DMG')??0)+Math.max(0,event.critOverflowPoints-used)*(event.critDamagePerOverflow??0));
      }
      hitStats=[...byStat].map(([stat,value])=>({stat,value}));
    }
    const routed=routeDamageModifiers(modifiers,event);
    const hitEffects=routed.effects;
    notes.push(...routed.warnings);
    if(instantId&&routed.warnings.length)invalidGroups.add(instantId);
    if(lootId&&routed.warnings.length)badLoot.add(lootId);
    const elementalRes=selectedEnemyProfile?.resByElement;
    if(lootId&&elementalRes&&!Number.isFinite(elementalRes[event.element]))badLoot.add(lootId);
    if(group&&elementalRes&&(!Number.isFinite(elementalRes[event.element])))invalidGroups.add(group.id);
    const hitEnemy={...enemyProfile,enemyRes:elementalRes?.[event.element]??enemyProfile.enemyRes,attackerLevel:attacker?.level??enemyProfile.attackerLevel,element:event.element,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat,
      vulnerability:enemyProfile.vulnerability+(event.vulnerabilityBonus??0),multiplier:event.coefficient+(event.elationAtkCoefficient??0)*(hitStats.find(s=>s.stat==='Elation')?.value??0)/100,defIgnore:enemyProfile.defIgnore+(event.defIgnoreBonus||0)};
    let average:number|null=null,nonCrit:number|null=null,crit:number|null=null;
    if(event.kind==='direct'){
      const result=calculateDirectDamage({stats:hitStats,scenario:hitEnemy,effects:hitEffects});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
    }else if(event.kind==='dot'){
      const result=calculateSpecialDamage({stats:hitStats,enemy:hitEnemy,
        scenario:{...DEFAULT_SPECIAL_SCENARIO,kind:'dot',dotElement:event.element,
          attackMultiplier:event.coefficient,scalingStat:event.scalingStat==='none'?'ATK':event.scalingStat},effects:hitEffects});
      if(result){average=result.damage;nonCrit=result.damage;}
    }else if(event.kind==='detonation'){
      const tick=event.preMitigatedInput??settings.dotTickDamage;
      if(Number.isFinite(tick)&&tick>=0){
        // An existing DoT's fully mitigated tick is supplied by the user.
        // Do NOT apply enemy DEF/RES a second time when Kafka detonates it.
        average=tick*event.coefficient/100;
        nonCrit=average;
      }
    }else if(event.kind==='elation'){
      const points=event.pointsOverride??(event.usingBanger?settings.certifiedBangerPoints:settings.punchline);
      const result=calculateElationDamage({stats:hitStats,enemy:hitEnemy,effects:hitEffects,settings:{
        points,merrymakeBonus,coefficient:event.coefficient,
        usingBanger:event.usingBanger===true,additionalElation:attacker?.additionalElation??(attacker?0:input.additionalElation??0)
      }});
      if(result){average=result.average;nonCrit=result.nonCrit;crit=result.crit;}
      else notes.push(event.label+': Elation result unavailable at this character level or with current inputs (Lv80-only baseline).');
    }
    if(average===null||nonCrit===null||!Number.isFinite(average)||!Number.isFinite(nonCrit)||(crit!==null&&!Number.isFinite(crit))){
      const reason='Damage unavailable for this coefficient or scenario.';
      diagnostics.push({order:event.order??0,label:event.label,status:'unsupported',reason});notes.push(event.label+': '+reason);continue;
    }
    let resolvedDamage:number|undefined;
    const outcomes=group?input.instantCritOutcomes?.[group.id]:undefined;
    if(outcomes&&group){
      const outcome=instantHitIndex===undefined?undefined:outcomes[instantHitIndex];
      const rate=hitStats.find(s=>s.stat==='CRIT Rate')?.value??0;
      if(typeof outcome!=='boolean'||(outcome&&(crit===null||rate<=0))||(!outcome&&crit!==null&&rate>=100))invalidGroups.add(group.id);
      else resolvedDamage=outcome?crit!:nonCrit;
    }
    const lootOutcomes=loot?input.lootCritOutcomes?.[loot.id]:undefined;
    if(loot&&lootOutcomes!==undefined){
      const outcome=lootOutcomes[(lootSeen.get(loot.id)??0)-1];
      const rate=hitStats.find(s=>s.stat==='CRIT Rate')?.value??0;
      if(typeof outcome!=='boolean'||!Number.isFinite(rate)||(outcome&&(crit===null||rate<=0))||(!outcome&&crit!==null&&rate>=100))badLoot.add(loot.id);
      else resolvedDamage=outcome?crit!:nonCrit;
    }
    if(instantEligible===true&&event.preMitigatedInput===undefined&&!lootId){
      if(!scoped&&!instantId)instantTally+=average*event.count;
      if(group&&attackerId!==group.ahaUnitId)totals.set(group.id,(totals.get(group.id)??0)+(resolvedDamage??average)*event.count);
    }
    const target=event.target;
    rows.push({label:event.label,kind:event.preMitigatedInput!==undefined?'true':event.kind,count:event.count,
      average:rounded(average*event.count),nonCrit:rounded(nonCrit*event.count),
      crit:crit===null?null:rounded(crit*event.count),element:event.element,
      isFollowUp:event.isFollowUp===true,target,attackerId,enemyId,instantId,instantHitIndex,lootId,...(resolvedDamage!==undefined?{resolvedDamage:rounded(resolvedDamage*event.count)}:{})});
    if(instantId)lastRow.set(instantId,rows.length-1);
    if(lootId){lootTotal.set(lootId,(lootTotal.get(lootId)??0)+(resolvedDamage??average)*event.count);lootLast.set(lootId,rows.length-1);}
  }
  if(scoped){
    // Any failed damage calculation or replay diagnostic makes this batch
    // unsafe for an authoritative share. No fallback to manual damage.
    const unknownOutcomes=Object.keys(input.instantCritOutcomes??{}).some(id=>!groupMap.has(id));
    for(const group of groupMap.values()){
      const total=totals.get(group.id)??0;
      const outcomes=input.instantCritOutcomes?.[group.id];
      const mode=outcomes===undefined?'expected':'explicit';
      const complete=!!replay&&input.resourceReplayComplete!==false&&!orphanScopedHit&&!unknownOutcomes&&group.hitPlan?.length===group.expectedHits&&group.complete&&(!outcomes||outcomes.length===group.expectedHits)&&(group.universal?group.ahaUnitId===undefined&&group.shareCoefficient===0:!!group.ahaUnitId&&ahaTargets.get(group.id)?.size===group.enemyIds.length)&&groupMap.size===input.instantGroups!.length&&!invalidGroups.has(group.id)&&diagnostics.length===0&&replay.diagnostics.length===0&&group.enemyIds.length>=1&&group.enemyIds.length<=5&&new Set(group.enemyIds).size===group.enemyIds.length&&group.enemyIds.every(id=>!!input.enemyProfiles?.[id])&&Number.isFinite(group.shareCoefficient)&&group.shareCoefficient>=0&&group.shareCoefficient<=100000&&Number.isFinite(total)&&total>=0&&Number.isInteger(group.expectedHits)&&(group.universal?group.expectedHits>=0:group.expectedHits>0)&&(seen.get(group.id)??0)===group.expectedHits&&(group.universal||rows.filter(row=>row.instantId===group.id).some(row=>row.attackerId===group.ahaUnitId));
      const calculated=total*group.shareCoefficient/100/group.enemyIds.length;
      const share=complete&&Number.isFinite(calculated)?rounded(calculated):null;
      instantTallies.push({id:group.id,eligibleDamage:rounded(total),sharePerEnemy:share,complete:share!==null,mode});
      if(share===null){notes.push('Instant '+group.id+': True DMG unavailable; incomplete allocation, profiles or replay.');continue;}
      instantTally+=total;
      if(group.universal)continue;
      insertions.push({after:lastRow.get(group.id)!,rows:group.enemyIds.map(enemyId=>({label:'Instant · accumulated eligible ally damage share',kind:'true',count:1,average:share,nonCrit:share,crit:null,element:'Quantum',isFollowUp:false,target:'inspected',attackerId:group.ahaUnitId,enemyId,instantId:group.id,...(mode==='explicit'?{resolvedDamage:share}:{})}))});
    }
    // Insert shares and Loot rewards together after validating both families.
    if(input.instantCritOutcomes)notes.push('Explicit Instant outcomes use supplied crit/non-crit results; totals use resolved damage where supplied, expected damage otherwise.');
  }
  if(input.lootGroups){
    for(const loot of lootMap.values()){
      const damage=lootTotal.get(loot.id)??0,ids=loot.hitPlan.map(h=>h.enemyId),hp=loot.postHitHp;
      const sword=loot.swordCoefficient!==undefined;
      const outcomes=input.lootCritOutcomes?.[loot.id],mode=outcomes===undefined?'expected':'explicit';
      const validHp=!!hp&&Object.keys(hp).length===ids.length&&ids.every(id=>Object.prototype.hasOwnProperty.call(hp,id)&&Number.isFinite(hp[id])&&hp[id]>=0);
      const targetId=sword&&validHp&&hp&&ids.length?ids.reduce((best,id)=>hp[id]>hp[best]?id:best,ids[0]):undefined;
      const complete=!!replay&&input.resourceReplayComplete!==false&&!orphanLoot&&!unknownLootOutcomes&&(!outcomes||outcomes.length===ids.length)&&lootMap.size===input.lootGroups.length&&!badLoot.has(loot.id)&&diagnostics.length===0&&replay.diagnostics.length===0&&ids.length>=1&&ids.length<=5&&new Set(ids).size===ids.length&&lootSeen.get(loot.id)===ids.length&&Number.isFinite(damage)&&damage>=0&&(!sword||validHp&&!!targetId&&!!hp&&hp[targetId]>0&&Number.isFinite(loot.swordCoefficient)&&loot.swordCoefficient!>=0&&loot.swordCoefficient!<=100);
      const swordDamage=complete&&sword?rounded(damage*loot.swordCoefficient!/100):null;
      lootTallies.push({id:loot.id,damage:rounded(damage),swordDamage,targetId:complete?targetId:undefined,complete,mode});
      if(!complete){notes.push('Loot '+loot.id+': damage tally incomplete; Sword withheld.');continue;}
      if(swordDamage!==null)insertions.push({after:lootLast.get(loot.id)!,rows:[{label:'Big Flipping Sword · derived True DMG',kind:'true',count:1,average:swordDamage,nonCrit:swordDamage,crit:null,element:'Imaginary',isFollowUp:false,target:'inspected',attackerId:loot.unitId,enemyId:targetId,lootId:loot.id,...(mode==='explicit'?{resolvedDamage:swordDamage}:{})}]});
    }
  }
  if(input.lootCritOutcomes)notes.push('Explicit Loot outcomes use supplied crit/non-crit results; Sword uses resolved damage, not expected damage.');
  if(orphanLoot)notes.push('Unrecognized Loot hit identity; derived Loot rewards unavailable.');
  for(const entry of insertions.sort((a,b)=>b.after-a.after))rows.splice(entry.after+1,0,...entry.rows);
  if(!scoped&&replay&&sequence.instantShare&&instantTally>0){
    const share=sequence.instantShare;
    if(Number.isFinite(share.coefficient)&&share.coefficient>=0&&Number.isInteger(share.enemyCount)&&share.enemyCount>=1&&share.enemyCount<=5){
      const damage=rounded(instantTally*share.coefficient/100/share.enemyCount);
      rows.push({label:'Instant · accumulated eligible ally damage share',kind:'true',count:1,average:damage,nonCrit:damage,crit:null,element:'Quantum',isFollowUp:false,target:'inspected'});
    }
  }
  const supportResults:{label:string;value:number}[]=[...(sequence.state??[])];
  const support=sequence.support;
  if(support?.kind==='healing'){
    const def=stats.find(x=>x.stat==='DEF')?.value;
    if(def!==undefined&&Number.isFinite(def)){
      const healing=(def*support.coefficient/100+support.flat)*Math.max(0,1+(stats.find(x=>x.stat==='Outgoing Healing Boost')?.value??0)/100);
      supportResults.push({label:'Healing per ally',value:rounded(healing)},{label:'Lowest-HP ally (two instances)',value:rounded(healing*(support.repeat??1))});
    }else notes.push('DEF unavailable; healing excluded.');
  }
  if(support?.kind==='repellency'){
    const incoming=settings.incomingDamage??0;
    const points=Math.min(settings.certifiedBangerPoints,support.maxPoints??0);
    const capacity=points*(support.capacityPerPoint??0);
    const reduced=incoming*(1-(support.lowHpReduction??0)/100);
    const absorbed=Math.min(capacity,reduced*support.coefficient/100);
    supportResults.push({label:'Repellency capacity',value:rounded(capacity)},{label:'Damage absorbed (assumed reduction first)',value:rounded(absorbed)},{label:'Remaining incoming damage',value:rounded(reduced-absorbed)});
  }
  const derivedDamageEvents:NonNullable<SequenceResult['derivedDamageEvents']>=[];
  for(const row of rows)if(row.kind==='true'&&row.attackerId&&row.enemyId&&(row.lootId||row.instantId)){
    const scope=row.lootId?'loot':'instant';const id=row.lootId??row.instantId!;
    derivedDamageEvents.push({id:JSON.stringify([scope,id,row.enemyId]),kind:'true',attackerId:row.attackerId,enemyId:row.enemyId,damage:row.resolvedDamage??row.average,scope,mode:row.resolvedDamage===undefined?'expected':'explicit'});
  }
  const byEnemy=new Map<string,number>();
  for(const row of rows)if(row.enemyId)byEnemy.set(row.enemyId,(byEnemy.get(row.enemyId)??0)+(row.resolvedDamage??row.average));
  const enemyTotals=Object.fromEntries([...byEnemy].map(([id,value])=>[id,rounded(value)]));
  return {rows,supportResults,derivedDamageEvents,enemyTotals:replay?enemyTotals:undefined,lootTallies:input.lootGroups?lootTallies:undefined,instantTallies:scoped?instantTallies:undefined,instantTally:replay?rounded(instantTally):undefined,
    inspectedTotal:rounded(rows.filter(x=>x.target==='inspected').reduce((n,x)=>n+(x.resolvedDamage??x.average),0)),
    adjacentTotal:rounded(rows.filter(x=>x.target==='adjacent').reduce((n,x)=>n+(x.resolvedDamage??x.average),0)),
    notes:[...new Set(notes)],diagnostics,activeEffects:replay?.active};
}
