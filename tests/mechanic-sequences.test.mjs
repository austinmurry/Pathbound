import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/mechanicSequences.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {buildMechanicSequence,getMechanicTemplates,DEFAULT_MECHANIC_SETTINGS,sanitizeMechanicSettings}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(code));
const params=(p)=>Array.from({length:10},()=>p);
const skills={
 '150503':{params:params([1.6,5,1.2,88])},'150504':{params:params([1,.25,240,10,.2,.24,.16,.28])},
 '151103':{params:params([8,2,5,.6,.2,3])},'150204':{params:params([.2])},
 '100502':{params:params([1.6,.75,.6])},'100503':{params:params([.8,1,2,2.9,1])},
 '130704':{params:params([2.4,.65,.12,3,1.8,7,.2,50])},
 '141003':{params:params([2,3,.25,.8,8,.15])}
};
const t=(id,c,settings={})=>buildMechanicSequence({mechanicId:id,characterId:c,skills,traceLevels:Object.fromEntries(Object.keys(skills).map(k=>[k,10])),settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,...settings}});
test('Evanescia ultimate includes area hit and five separately counted random hits',()=>{
 const x=t('evanesciaUltimate','1505');
 assert.equal(x.events.length,2);
 assert.deepEqual(x.events.map(e=>[e.count,e.coefficient,e.kind]),[[1,160,'direct'],[5,120,'direct']]);
 assert.ok(x.notes.some(n=>n.includes('not a guaranteed outcome')));
});
test('Master Fox follow-up triggers only when accumulated Energy reaches 240',()=>{
 assert.equal(t('evanesciaFox','1505',{energyAccumulated:239}).events.length,0);
 const x=t('evanesciaFox','1505',{energyAccumulated:240});
 assert.equal(x.events.length,1);
 assert.equal(x.events[0].isFollowUp,true);
});
test('Aha Elation ultimate includes one area plus five random hits',()=>{
 const x=t('ahaUltimate','1511');
 assert.deepEqual(x.events.map(e=>[e.count,e.coefficient,e.kind]),[[1,200,'elation'],[5,60,'elation']]);
});
test('Yao Guang Great Boon requires Certified Banger and adds one event for SP-consuming attacks',()=>{
 assert.equal(t('yaoGreatBoon','1502').events.length,0);
 const enabled=t('yaoGreatBoon','1502',{certifiedBanger:true,skillPointSpent:true});
 assert.equal(enabled.events[0].count,2);
 assert.equal(enabled.events[0].coefficient,20);
});
test('Kafka Skill detonates existing DoTs once without replicating enemy mitigation',()=>{
 const x=t('kafkaSkill','1005',{dotTickDamage:1000,dotCount:3});
 assert.deepEqual(x.events.map(e=>[e.kind,e.count,e.coefficient]),[['direct',1,160],['detonation',3,75]]);
 assert.equal(t('kafkaSkill','1005').events.length,1);
});
test('Kafka Ultimate provides its own Shock proc without inventing other DoT stacks',()=>{
 const x=t('kafkaUltimate','1005');
 assert.deepEqual(x.events.map(e=>[e.kind,e.coefficient]),[['direct',80],['dot',290]]);
});
test('Black Swan Arcana scales with stacks and unlocks 3/7 stack mechanics',()=>{
 const x=t('blackSwanArcana','1307',{arcanaStacks:7,adjacentTargets:2});
 assert.equal(x.events[0].coefficient,312);
 assert.equal(x.events[0].defIgnoreBonus,20);
 assert.equal(x.events[1].count,2);
 assert.equal(x.nextArcanaStacks,1);
 assert.equal(t('blackSwanArcana','1307',{arcanaStacks:7,epiphany:true}).nextArcanaStacks,7);
 assert.equal(t('blackSwanArcana','1307',{arcanaStacks:2,adjacentTargets:2}).events.length,1);
});
test('Hysilens Zone triggers are capped at the skill limit',()=>{
 assert.equal(t('hysilensZone','1410',{zoneTriggers:30}).events[0].count,8);
});
test('missing skills or inactive ability prevents fabricated hits',()=>{
 const off=buildMechanicSequence({mechanicId:'evanesciaUltimate',characterId:'1505',skills,traceLevels:{'150503':10},settings:DEFAULT_MECHANIC_SETTINGS});
 assert.equal(off.events.length,0);
 const noLevel=buildMechanicSequence({mechanicId:'evanesciaUltimate',characterId:'1505',skills,traceLevels:{},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true}});
 assert.equal(noLevel.events.length,0);
 assert.equal(buildMechanicSequence({mechanicId:'evanesciaUltimate',characterId:'1005',skills,traceLevels:{},settings:DEFAULT_MECHANIC_SETTINGS}),null);
 assert.equal(getMechanicTemplates('1005').length,2);
});
test('scenario values are bounded and invalid numbers rejected',()=>{
 const x=sanitizeMechanicSettings({arcanaStacks:500,dotTickDamage:Infinity,certifiedBanger:true,zoneTriggers:100});
 assert.equal(x.arcanaStacks,100);
 assert.equal(x.dotTickDamage,0);
 assert.equal(x.certifiedBanger,true);
 assert.equal(x.zoneTriggers,100);
});

test('action packets carry explicit stable provenance, order and target',()=>{
 const seq=t('blackSwanArcana','1307',{arcanaStacks:7,adjacentTargets:2});
 assert.deepEqual(seq.events.map(e=>e.target),['inspected','adjacent']);
 assert.deepEqual(seq.events.map(e=>e.order),[0,1]);
 assert.equal(seq.events[0].source.abilityId,'130704');
 assert.equal(seq.events[0].source.formId,'1307');
 assert.equal(seq.events[0].source.level,10);
 assert.equal(seq.events[0].trigger,'dot_tick');
});
test('missing indexed hit counts and caps do not create default damage',()=>{
 const build=(id,c,skill,p)=>buildMechanicSequence({mechanicId:id,characterId:c,skills:{[skill]:{params:[p]}},traceLevels:{[skill]:1},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,zoneTriggers:8,energyAccumulated:240}});
 assert.equal(build('evanesciaUltimate','1505','150503',[1.6,undefined,1.2]).events.length,1);
 assert.equal(build('evanesciaFox','1505','150504',[1]).events.length,0);
 assert.equal(build('hysilensZone','1410','141003',[2,3,.25,.8]).events.length,0);
});

test('missing random hit counts are rejected for both multi-hit ultimates, but omitted counts still mean one hit',()=>{
 const build=(id,c,skill,p)=>buildMechanicSequence({mechanicId:id,characterId:c,skills:{[skill]:{params:[p]}},traceLevels:{[skill]:1},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true}});
 for(const count of [undefined,null,0,NaN,1.5]){
  const ev=build('evanesciaUltimate','1505','150503',[1.6,count,1.2]);
  const aha=build('ahaUltimate','1511','151103',[8,2,count,.6]);
  for(const seq of [ev,aha]){
   assert.equal(seq.events.length,1);
   assert.equal(seq.events[0].count,1);
   assert.ok(seq.notes.some(n=>n.includes('invalid or missing coefficient/hit count')));
  }
 }
});

test('Kafka blast includes adjacent direct hits but detonates only primary DoTs',()=>{
 const x=t('kafkaSkill','1005',{dotTickDamage:1000,dotCount:3,adjacentTargets:2});
 assert.deepEqual(x.events.map(e=>[e.kind,e.count,e.coefficient,e.target]),[['direct',1,160,'inspected'],['direct',2,60,'adjacent'],['detonation',3,75,'inspected']]);
});

test('Phase 6D action templates use recorded coefficients and unlocked bounce trace',()=>{
 const input={mechanicId:'evanesciaUltimate',characterId:'1505',skills,traceLevels:{'150503':10},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,enemyCount:1},majorTraceParams:{'1505101':[.3,1,2,4,.5]}};
 assert.equal(buildMechanicSequence(input).events[1].count,9);
 assert.equal(buildMechanicSequence({...input,settings:{...input.settings,enemyCount:2}}).events[1].count,7);
 assert.equal(buildMechanicSequence({...input,majorTraceParams:{}}).events[1].count,5);
});
