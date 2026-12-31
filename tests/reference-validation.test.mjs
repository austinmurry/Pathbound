// Reference inputs: pinned StarRailRes 03907e798b46f9eb109a1f882055cdf49ce3d374
// Independent observed example outputs: https://www.prydwen.gg/star-rail/guides/damage-formula
// Expected character values are independently hand-derived from pinned inputs, not Fribbels outputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
function url(file,deps={}){
 let js=ts.transpileModule(readFileSync(new URL('../src/'+file+'.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
 for(const [key,value] of Object.entries(deps))js=js.replace(new RegExp("from ['\"]\\./"+key+"['\"]","g"),'from '+JSON.stringify(value));
 return 'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
}
const adapter=url('combatAdapter'),direct=url('damagePreview'),special=url('specialDamage'),elation=url('elationDamage');
const {calculateDirectDamage,DEFAULT_DAMAGE_SCENARIO}=await import(direct);
const {buildMechanicSequence,DEFAULT_MECHANIC_SETTINGS}=await import(url('mechanicSequences'));
const {evaluateMechanicSequence}=await import(url('mechanicSimulator',{combatAdapter:adapter,damagePreview:direct,specialDamage:special,elationDamage:elation}));
const {calculateTeamEffects}=await import(url('teamBuffs',{combatAdapter:adapter}));
const skills={"100502":{"id":"100502","name":"Caressing Moonlight","params":[[0.8,0.6,0.3],[0.88,0.615,0.33],[0.96,0.63,0.36],[1.04,0.645,0.39],[1.12,0.66,0.42],[1.2,0.675,0.45],[1.3,0.6937,0.4875],[1.4,0.7125,0.525],[1.5,0.7312,0.5625],[1.6,0.75,0.6]]},"100503":{"id":"100503","name":"Twilight Trill","params":[[0.48,1,2,1.16,0.8],[0.512,1,2,1.2688,0.82],[0.544,1,2,1.3775,0.84],[0.576,1,2,1.4863,0.86],[0.608,1,2,1.595,0.88],[0.64,1,2,1.7581,0.9],[0.68,1,2,1.9756,0.925],[0.72,1,2,2.2475,0.95],[0.76,1,2,2.5737,0.975],[0.8,1,2,2.9,1]]},"121703":{"id":"121703","name":"Tail: Spiritual Domination","params":[[0.15,0.24,2],[0.155,0.256,2],[0.16,0.272,2],[0.165,0.288,2],[0.17,0.304,2],[0.175,0.32,2],[0.1812,0.34,2],[0.1875,0.36,2],[0.1938,0.38,2],[0.2,0.4,2]]},"130704":{"id":"130704","name":"Loom of Fate's Caprice","params":[[0.96,0.5,0.048,3,0.72,7,0.2,50],[1.1184,0.515,0.0559,3,0.8388,7,0.2,50],[1.2768,0.53,0.0638,3,0.9576,7,0.2,50],[1.4352,0.545,0.0718,3,1.0764,7,0.2,50],[1.5936,0.56,0.0797,3,1.1952,7,0.2,50],[1.752,0.575,0.0876,3,1.314,7,0.2,50],[1.896,0.5938,0.0948,3,1.422,7,0.2,50],[2.04,0.6125,0.102,3,1.53,7,0.2,50],[2.22,0.6312,0.111,3,1.665,7,0.2,50],[2.4,0.65,0.12,3,1.8,7,0.2,50]]},"130903":{"id":"130903","name":"Vox Harmonique, Opus Cosmique","params":[[0.152,90,50,0.72,1,1.5],[0.1596,90,65,0.768,1,1.5],[0.1672,90,80,0.816,1,1.5],[0.1748,90,95,0.864,1,1.5],[0.1824,90,110,0.912,1,1.5],[0.19,90,125,0.96,1,1.5],[0.1995,90,143.75,1.02,1,1.5],[0.209,90,162.5,1.08,1,1.5],[0.2185,90,181.25,1.14,1,1.5],[0.228,90,200,1.2,1,1.5]]},"130904":{"id":"130904","name":"Tonal Resonance","params":[[0.05,2],[0.065,2],[0.08,2],[0.095,2],[0.11,2],[0.125,2],[0.1437,2],[0.1625,2],[0.1812,2],[0.2,2]]},"141003":{"id":"141003","name":"Maelstrom Rhapsody","params":[[1.2,3,0.15,0.32,8,0.15],[1.28,3,0.16,0.3728,8,0.15],[1.36,3,0.17,0.4256,8,0.15],[1.44,3,0.18,0.4784,8,0.15],[1.52,3,0.19,0.5312,8,0.15],[1.6,3,0.2,0.584,8,0.15],[1.7,3,0.2125,0.632,8,0.15],[1.8,3,0.225,0.68,8,0.15],[1.9,3,0.2375,0.74,8,0.15],[2,3,0.25,0.8,8,0.15]]},"150202":{"id":"150202","name":"Decalight Unveils All","params":[[3,0.1,3],[3,0.11,3],[3,0.12,3],[3,0.13,3],[3,0.14,3],[3,0.15,3],[3,0.1625,3],[3,0.175,3],[3,0.1875,3],[3,0.2,3]]},"150203":{"id":"150203","name":"Hexagram of Feathered Fortune","params":[[5,0.1,3,20,1],[5,0.11,3,20,1],[5,0.12,3,20,1],[5,0.13,3,20,1],[5,0.14,3,20,1],[5,0.15,3,20,1],[5,0.1625,3,20,1],[5,0.175,3,20,1],[5,0.1875,3,20,1],[5,0.2,3,20,1]]},"150204":{"id":"150204","name":"Behold Wherever Light Unfolds","params":[[0.1],[0.11],[0.12],[0.13],[0.14],[0.15],[0.1625],[0.175],[0.1875],[0.2]]},"150503":{"id":"150503","name":"Swordsong: Absolution Denied","params":[[0.8,5,0.72,88],[0.88,5,0.768,88],[0.96,5,0.816,88],[1.04,5,0.864,88],[1.12,5,0.912,88],[1.2,5,0.96,88],[1.3,5,1.02,88],[1.4,5,1.08,88],[1.5,5,1.14,88],[1.6,5,1.2,88]]},"150504":{"id":"150504","name":"Youth: Halcyon Evermore","params":[[0.5,0.125,240,10,0.2,0.12,0.08,0.14],[0.55,0.1375,240,10,0.2,0.132,0.088,0.154],[0.6,0.15,240,10,0.2,0.144,0.096,0.168],[0.65,0.1625,240,10,0.2,0.156,0.104,0.182],[0.7,0.175,240,10,0.2,0.168,0.112,0.196],[0.75,0.1875,240,10,0.2,0.18,0.12,0.21],[0.8125,0.2031,240,10,0.2,0.195,0.13,0.2275],[0.875,0.2188,240,10,0.2,0.21,0.14,0.245],[0.9375,0.2344,240,10,0.2,0.225,0.15,0.2625],[1,0.25,240,10,0.2,0.24,0.16,0.28]]},"151103":{"id":"151103","name":"Aha! Let There Be Laughter","params":[[8,1.2,5,0.36,0.2,3],[8,1.28,5,0.384,0.2,3],[8,1.36,5,0.408,0.2,3],[8,1.44,5,0.432,0.2,3],[8,1.52,5,0.456,0.2,3],[8,1.6,5,0.48,0.2,3],[8,1.7,5,0.51,0.2,3],[8,1.8,5,0.54,0.2,3],[8,1.9,5,0.57,0.2,3],[8,2,5,0.6,0.2,3]]}};
test('Prydwen published in-game ordinary damage examples (within one displayed damage point)',()=>{
 const cases=[
 [1062,'Lightning',25.8,10,60,20,false,312],
 [1062,'Lightning',25.8,10,60,20,true,346],
 [1062,'Lightning',25.8,10,60,0,false,389],
 [1432,'Quantum',18.6,25,70,20,false,518],
 [1432,'Quantum',18.6,25,70,0,false,648]
 ];
 for(const [atk,element,bonus,dmg,multiplier,enemyRes,broken,expected] of cases){
  const result=calculateDirectDamage({stats:[{stat:'ATK',value:atk},{stat:element+' DMG',value:bonus}],scenario:{...DEFAULT_DAMAGE_SCENARIO,attackerLevel:50,enemyLevel:50,element,dmgBonus:dmg,multiplier,enemyRes,broken}});
  assert.ok(Math.abs(Math.round(result.nonCrit)-expected)<=1,JSON.stringify({result,expected}));
 }
});
const stats=[{stat:'ATK',value:2000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:100},{stat:'Elation',value:100}];
const scenario=DEFAULT_DAMAGE_SCENARIO;
function run(mechanicId,characterId,options={}){
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,...options};
 const sequence=buildMechanicSequence({mechanicId,characterId,traceLevels:Object.fromEntries(Object.keys(skills).map(id=>[id,10])),skills,settings});
 return evaluateMechanicSequence({sequence,stats,enemy:scenario,settings});
}
test('pinned level-10 direct and DoT action reference calculations',()=>{
 assert.equal(run('evanesciaUltimate','1505').inspectedTotal,6840);
 assert.equal(run('evanesciaFox','1505',{energyAccumulated:240}).inspectedTotal,900);
 assert.equal(run('kafkaSkill','1005',{dotTickDamage:1000,dotCount:3,adjacentTargets:2}).inspectedTotal,3690);
 assert.equal(run('kafkaSkill','1005',{adjacentTargets:2}).adjacentTotal,1080);
 assert.equal(run('kafkaUltimate','1005').inspectedTotal,3330);
 assert.equal(run('blackSwanArcana','1307',{arcanaStacks:7,adjacentTargets:2}).inspectedTotal,3120);
 assert.equal(run('hysilensZone','1410',{zoneTriggers:8}).inspectedTotal,5760);
});
test('pinned level-10 support coefficients and conversion reference values',()=>{
 const data={character_skills:skills};
 const ability=(skillId,casterId)=>({skillId,casterId,id:casterId+':'+skillId,casterName:casterId,label:skillId,level:10,enabled:true,needsCasterSheet:true});
 const result=calculateTeamEffects({targetId:'dps',abilities:[ability('121703','h'),ability('130904','r'),ability('130903','r'),ability('150202','y'),ability('150203','y')],data,casterStats:{r:{ATK:3000},y:{Elation:200}}});
 assert.deepEqual(result.effects.map(e=>[e.stat,e.value]),[['ATK%',40],['CRIT DMG',20],['ATK',884],['Elation',40]]);
 assert.equal(result.damageEffects[0].value,20);
});
test('pinned Elation action coefficient checks, not independent Elation damage parity',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,skillPointSpent:true};
 for(const [mechanicId,characterId,expected] of [['ahaUltimate','1511',[[200,1],[60,5]]],['evanesciaElation','1505',[[16,1]]],['yaoGreatBoon','1502',[[20,2]]]]){
  const seq=buildMechanicSequence({mechanicId,characterId,traceLevels:Object.fromEntries(Object.keys(skills).map(id=>[id,10])),skills,settings});
  assert.deepEqual(seq.events.map(e=>[e.coefficient,e.count]),expected);
 }
});
// Independently derived scalar expectations from pinned Fribbels damageCalculator.ts
// 098033cd2f4337ee40b3df0c2905d58074560187, level 80; final/true multipliers = 1.
test('Fribbels source-derived Elation scalar benchmarks with matched assumptions',async()=>{
 const {calculateElationDamage}=await import(elation);
 const cases=[{"c":20,"e":100,"p":60,"m":0,"cr":0,"cd":100,"res":0,"pen":0,"def":0,"v":0,"broken":false,"level":80,"expected":2712.6385},{"c":60,"e":150,"p":240,"m":20,"cr":50,"cd":100,"res":20,"pen":10,"def":30,"v":20,"broken":true,"level":95,"expected":42605.7075},{"c":200,"e":0,"p":0,"m":0,"cr":100,"cd":50,"res":20,"pen":40,"def":100,"v":0,"broken":false,"level":80,"expected":24413.7467}];
 for(const c of cases){
  const result=calculateElationDamage({stats:[{stat:'Elation',value:c.e},{stat:'CRIT Rate',value:c.cr},{stat:'CRIT DMG',value:c.cd}],enemy:{...scenario,enemyLevel:c.level,enemyRes:c.res,resPen:c.pen,defIgnore:c.def,vulnerability:c.v,broken:c.broken,dmgBonus:500},settings:{points:c.p,merrymakeBonus:c.m,coefficient:c.c,usingBanger:true,additionalElation:0}});
  assert.equal(result.average,c.expected);
 }
});
test('Aha own Ultimate uses Certified Banger rather than team Punchline',()=>{
 const a=run('ahaUltimate','1511',{certifiedBangerPoints:60,punchline:0});
 const b=run('ahaUltimate','1511',{certifiedBangerPoints:60,punchline:240});
 const c=run('ahaUltimate','1511',{certifiedBangerPoints:0,punchline:60});
 assert.equal(a.inspectedTotal,b.inspectedTotal);
 assert.ok(a.inspectedTotal>c.inspectedTotal);
});

test('Elation family basic and special action references',()=>{
 const data={...skills,'150501':{params:Array.from({length:10},()=>[.9])},'150502':{params:Array.from({length:10},()=>[1,3,1.5,10])},'150520':{params:Array.from({length:10},()=>[5,1.1])},'150201':{params:Array.from({length:10},()=>[.9,.3])},'150220':{params:Array.from({length:10},()=>[1,1,.16,3,5,.2])},'151101':{params:Array.from({length:10},()=>[.5,1])},'151102':{params:Array.from({length:10},()=>[.2,.5,0,0,1,1])},'151120':{params:Array.from({length:10},()=>[.6,.2])}};
 for(const [mechanicId,characterId,expected] of [
 ['evanesciaBasic','1505',[[90,1]]],['evanesciaSkill','1505',[[300,1],[150,2],[16,1],[16,2]]],['evanesciaElationSkill','1505',[[110,1]]],['yaoBasic','1502',[[90,1],[30,2]]],['yaoElationSkill','1502',[[100,1],[20,5]]],['ahaBasic','1511',[[50,1]]],['ahaSkill','1511',[[50,1]]],['ahaElationSkill','1511',[[60,1]]]]){
 const seq=buildMechanicSequence({mechanicId,characterId,skills:data,traceLevels:Object.fromEntries(Object.keys(data).map(id=>[id,10])),settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,adjacentTargets:2}});
 assert.deepEqual(seq.events.map(e=>[e.coefficient,e.count]),expected);
 }
});
test('major trace stat conversions respect thresholds, caps and unlock eligibility',async()=>{
 const {majorTraceParameters,majorTraceStatEffects}=await import(url('hsrEffects'));
 const nodes={'1502101':{id:'1502101',params:[[120,.3,1,.01,200]],levels:[{promotion:2}]},'1511103':{id:'1511103',params:[[125,150,1.2,1.5,.3]],levels:[{promotion:6}]}};
 const ids=Object.keys(nodes),unlocks={'1502101':true,'1511103':true};
 assert.deepEqual(majorTraceParameters(ids,nodes,unlocks,1),{});
 const p=majorTraceParameters(ids,nodes,unlocks,6);
 assert.equal(majorTraceStatEffects('1502',p,[{stat:'SPD',value:119}]).length,0);
 assert.equal(majorTraceStatEffects('1502',p,[{stat:'SPD',value:160}])[0].value,70);
 assert.equal(majorTraceStatEffects('1502',p,[{stat:'SPD',value:400}])[0].value,230);
 assert.equal(majorTraceStatEffects('1511',p,[{stat:'SPD',value:149}])[0].value,120);
 assert.equal(majorTraceStatEffects('1511',p,[{stat:'SPD',value:150}])[0].value,150);
});

test('remaining Elation forms resolve distinct indexed actions, including split final damage and Fervor',()=>{
 const data={...skills,'150120':{params:[[.25,.5,20,2]]},'150301':{params:[[.9]]},'150621':{params:[[.9,6]]},'151321':{params:[[.6,.21,10,.18]]},'800920':{params:[[8,.2,.6]]},'801020':{params:[[8,.2,.6]]}};
 const build=(mechanicId,characterId,extra={})=>buildMechanicSequence({mechanicId,characterId,skills:data,traceLevels:Object.fromEntries(Object.keys(data).map(id=>[id,1])),settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,...extra}});
 assert.deepEqual(build('sparxieElationSkill','1501').events.map(e=>[e.coefficient,e.count]),[[50,1],[25,20]]);
 assert.equal(build('pearlBasic','1503').events[0].scalingStat,'DEF');
 assert.equal(build('sw999EnhancedElation','1506').events[0].count,6);
 assert.deepEqual(build('waveflairEnhancedElation','1513',{fervor:30}).events.map(e=>[e.coefficient,e.count]),[[60,1],[18,10],[21,30]]);
 for(const id of ['8009','8010']){
  const seq=build('tb'+id+'ElationSkill',id,{enemyCount:3});
  assert.deepEqual(seq.events.map(e=>[e.coefficient,e.count]),[[20,8],[20,1]]);
  assert.equal(seq.events[0].source.formId,id);
 }
 assert.equal(build('tb8009ElationSkill','8010'),null);
});
test('Evanescia Ultimate talent uses Max Energy floor; Aha true damage share is not mitigated twice',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,certifiedBangerPoints:20,maxEnergy:100,enemyCount:2,instantDamage:10000};
 const ev=buildMechanicSequence({mechanicId:'evanesciaUltimate',characterId:'1505',skills,traceLevels:{'150503':10,'150504':10},settings});
 assert.deepEqual(ev.events.slice(2).map(e=>[e.coefficient,e.count,e.pointsOverride]),[[24,1,100],[28,5,100]]);
 const aha=buildMechanicSequence({mechanicId:'ahaElationSkill',characterId:'1511',skills:{...skills,'151120':{params:[[.6,.2]]}},traceLevels:{'151120':1},settings});
 const result=evaluateMechanicSequence({sequence:aha,stats,enemy:scenario,settings});
 assert.equal(result.rows.find(r=>r.kind==='true').average,1000);
});
test('additional major trace conversions respect character identity and caps',async()=>{
 const {majorTraceStatEffects}=await import(url('hsrEffects'));
 assert.equal(majorTraceStatEffects('1501',{'1501101':[2000,100,.05,.8]},[{stat:'ATK',value:4000}])[0].value,80);
 assert.equal(majorTraceStatEffects('1503',{'1503101':[2400,.32,100,.03,3600,.2]},[{stat:'DEF',value:3400}])[0].value,62);
 assert.equal(majorTraceStatEffects('1506',{'1506101':[160,.5,1,.02,100]},[{stat:'SPD',value:180}])[0].value,90);
 assert.equal(majorTraceStatEffects('1513',{'1513101':[140,.3,1,.01,200]},[{stat:'SPD',value:160}])[0].value,50);
 assert.equal(majorTraceStatEffects('8010',{'8010101':[1000,200,.1,.6]},[{stat:'ATK',value:2200}])[0].value,60);
 assert.equal(majorTraceStatEffects('8009',{'8010101':[1000,200,.1,.6]},[{stat:'ATK',value:2200}]).length,0);
});

test('Sparxie farming coefficients and Talent bounces use recorded ranks',()=>{
 const data={'150108':{params:[[1,.5]]},'150109':{params:[[2,1,2,.2,.1]]},'150104':{params:[[.2,.48,.4,.2]]}};
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,farming:3,adjacentTargets:2};
 const seq=buildMechanicSequence({mechanicId:'sparxieEnhanced',characterId:'1501',skills:data,traceLevels:{'150108':1,'150109':1,'150104':1},settings});
 assert.deepEqual(seq.events.map(e=>[e.coefficient,e.count]),[[160,1],[80,2],[40,1],[20,2],[20,3]]);
});
test('Sparxie Ultimate uses Elation-scaled ATK coefficient and Great Boon accepts ally element',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true};
 const seq=buildMechanicSequence({mechanicId:'sparxieUltimate',characterId:'1501',skills:{'150103':{params:[[2,.5,.6]]}},traceLevels:{'150103':1},settings});
 assert.equal(seq.events[0].coefficient,50);
 assert.equal(seq.events[0].elationAtkCoefficient,60);
 const result=evaluateMechanicSequence({sequence:seq,stats:[{stat:'ATK',value:2000},{stat:'Elation',value:100}],enemy:scenario,settings});
 assert.equal(result.inspectedTotal,990);
 const boon=buildMechanicSequence({mechanicId:'yaoGreatBoon',characterId:'1502',skills,traceLevels:{'150204':10},settings:{...settings,certifiedBanger:true,allyElement:'Ice',allyElation:180,allyCritRate:80,allyCritDamage:150}});
 assert.equal(boon.events[0].element,'Ice');
 assert.equal(boon.events[0].minimumElation,180);
 assert.equal(boon.events[0].critRateOverride,80);
 assert.equal(boon.events[0].critDamageOverride,150);
});
test('Aha major trace extra hit uses selected Emanator element only when unlocked',()=>{
 const input={mechanicId:'ahaSkill',characterId:'1511',skills:{'151102':{params:[[.2,.5,0,0,1,1]]}},traceLevels:{'151102':1},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,allyElement:'Fire'}};
 assert.equal(buildMechanicSequence(input).events.length,1);
 const seq=buildMechanicSequence({...input,majorTraceParams:{'1511101':[.2,3,1]}});
 assert.deepEqual(seq.events.map(e=>[e.element,e.coefficient,e.isFollowUp??false]),[['Quantum',50,true],['Fire',20,false]]);
});

test('Pearl healing and bounded Repellency scenario',()=>{
 const data={'150302':{params:[[15,.12,240]]},'150304':{params:[[.5,.6,50,.3,200]]}};
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBangerPoints:5,incomingDamage:2000,lowHp:true};
 const calc=(mechanicId)=>evaluateMechanicSequence({sequence:buildMechanicSequence({mechanicId,characterId:'1503',skills:data,traceLevels:{'150302':1,'150304':1},settings}),stats:[{stat:'DEF',value:3000},{stat:'Outgoing Healing Boost',value:20}],enemy:scenario,settings});
 assert.deepEqual(calc('pearlSkill').supportResults.map(x=>x.value),[720,1440]);
 assert.deepEqual(calc('pearlRepellency').supportResults.map(x=>x.value),[1000,840,560]);
});
test('Silver Wolf Godmode gates bounces and applies bounded MMR scaling',()=>{
 const data={'150608':{params:[[3.36,0,100,1.4,3,60,2,.15]]},'150604':{params:[[60,240,.4,.004,3,.008]]}};
 const input={mechanicId:'sw999EnhancedBasic',characterId:'1506',skills:data,traceLevels:{'150608':1,'150604':1},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,hiddenMMR:120,enemyCount:2}};
 assert.equal(buildMechanicSequence(input).events.length,0);
 const seq=buildMechanicSequence({...input,settings:{...input.settings,godmode:true,certifiedBanger:true}});
 assert.deepEqual(seq.events.map(e=>[e.kind,e.count,e.coefficient]),[['elation',100,4.37],['elation',1,91]]);
 assert.equal(seq.events[0].critOverflowPoints,120);
});
test('Waveflair Fervor threshold uses fixed Punchline, independent of team points',()=>{
 const data={'151304':{params:[[10,.4,.72,30,20,1,1]]},'151320':{params:[[.6,10,.18]]}};
 const input={mechanicId:'waveflairFervor',characterId:'1513',skills:data,traceLevels:{'151304':1,'151320':1},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,fervor:9,punchline:99}};
 assert.equal(buildMechanicSequence(input).events.length,0);
 assert.deepEqual(buildMechanicSequence({...input,settings:{...input.settings,fervor:10}}).events.map(e=>[e.coefficient,e.count,e.pointsOverride]),[[60,1,20],[18,10,20]]);
});

test('Master Fox trace reports vulnerability and applies it only when explicitly pre-existing',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,energyAccumulated:240};
 const input={mechanicId:'evanesciaFox',characterId:'1505',skills,traceLevels:{'150504':10},settings,majorTraceParams:{'1505102':[.12,3]}};
 const seq=buildMechanicSequence(input);
 assert.equal(seq.events[0].vulnerabilityBonus,undefined);
 assert.deepEqual(seq.state.map(x=>x.value),[12,3]);
 assert.equal(buildMechanicSequence({...input,settings:{...settings,foxVulnerability:true}}).events[0].vulnerabilityBonus,12);
 assert.equal(buildMechanicSequence({...input,settings:{...settings,energyAccumulated:239}}).events.length,0);
});
test('Trailblazer targeted Ultimate branches by ally path and applies fixed Punchline',()=>{
 for(const id of ['8009','8010']){
  const skill=id+'03';
  const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true};
  const input={mechanicId:'tb'+id+'Ultimate',characterId:id,skills:{[skill]:{params:[[.5,3,.5,10,20,5]]}},traceLevels:{[skill]:1},settings};
  const basic=buildMechanicSequence(input);
  const linked={...input,majorTraceParams:{[id+'102']:[.15,1]},settings:{...settings,allyUnitId:'a'},teammateProfiles:{a:{id:'wrong',path:'Hunt'}}};
  const invalid=buildMechanicSequence(linked);
  assert.equal(invalid.state.at(-1).value,1);assert.match(invalid.state.at(-1).label,/Skill Points/);
  assert.ok(invalid.notes.some(n=>n.includes('unavailable')));
  assert.equal(basic.events.length,0);
  assert.deepEqual(basic.state.map(x=>x.value),[50,3,5,50]);
  const seq=buildMechanicSequence({...input,settings:{...settings,allyHasElation:true,allyElement:'Ice',allyElation:150,allyCritRate:80,allyCritDamage:100,allySkillCoefficient:60,allySkillHits:2}});
  assert.deepEqual(seq.state.map(x=>x.value),[50,3,5,10,20]);
  assert.equal(seq.events[0].pointsOverride,20);
  assert.equal(seq.events[0].critDamageOverride,150);
  assert.equal(seq.events[0].source.formId,id);
 }
});
test('Instant replay sums only explicitly eligible non-True damage, not true damage or unrelated hits',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,enemyCount:2};
 const seq=buildMechanicSequence({mechanicId:'ahaElationSkill',characterId:'1511',skills:{'151120':{params:[[.6,.2]]}},traceLevels:{'151120':1},settings});
 const hit={label:'ally hit',kind:'direct',coefficient:100,count:2,element:'Physical',scalingStat:'ATK',target:'inspected'};
 const timeline=[{kind:'hit',packet:hit,attackerId:'ally',enemyId:'enemy',instantEligible:true},{kind:'hit',packet:{...hit,count:1},attackerId:'ally',enemyId:'enemy'},{kind:'hit',packet:{...hit,kind:'detonation',scalingStat:'none',preMitigatedInput:1000,count:1},attackerId:'ally',enemyId:'enemy',instantEligible:true}];
 const result=evaluateMechanicSequence({sequence:seq,stats:[{stat:'ATK',value:2000}],enemy:scenario,settings,timeline});
 assert.equal(result.instantTally,1800);
 assert.equal(result.rows.at(-1).kind,'true');
 assert.equal(result.rows.at(-1).average,180);
});

test('Evanescia Talent conversion reads buffed CRIT DMG once and fails closed for missing rank',async()=>{
 const {characterTalentStatEffects}=await import(url('hsrEffects'));
 assert.equal(characterTalentStatEffects('1505',{'150504':10},skills,[{stat:'CRIT DMG',value:250}])[0].value,50);
 assert.equal(characterTalentStatEffects('1505',{},skills,[{stat:'CRIT DMG',value:250}]).length,0);
 assert.equal(characterTalentStatEffects('1502',{'150504':10},skills,[{stat:'CRIT DMG',value:250}]).length,0);
});
test('Resource transitions are unit-specific, bounded and nonrecursive',async()=>{
 const {EMPTY_RESOURCES,transitionResources}=await import(url('elationResources'));
 const units=[{id:'ev',characterId:'1505',resources:{...EMPTY_RESOURCES,accumulatedEnergy:220}},{id:'wave',characterId:'1513',resources:{...EMPTY_RESOURCES,fervor:9}},{id:'aha',characterId:'1511',resources:{...EMPTY_RESOURCES,wishpower:7}},{id:'sw',characterId:'1506',resources:{...EMPTY_RESOURCES,mmr:59}}];
 const ev=transitionResources(units,{kind:'evanesciaEnergy',unitId:'ev',amount:30,maxEnergy:240,threshold:240,exchangeCap:100});
 assert.equal(ev.units[0].resources.energy,30);
 assert.equal(ev.units[0].resources.banger,30);
 assert.equal(ev.units[0].resources.accumulatedEnergy,10);
 assert.equal(ev.signals[0].kind,'masterFoxReady');
 assert.equal(units[0].resources.accumulatedEnergy,220);
 const wave=transitionResources(units,{kind:'waveflairAttack',unitId:'wave',amount:1,cap:30,threshold:10,fixedPunchline:20});
 assert.equal(wave.signals[0].fixedPunchline,20);
 assert.equal(transitionResources(wave.units,{kind:'waveflairAttack',unitId:'wave',amount:1,cap:30,threshold:10,fixedPunchline:20}).signals.length,0);
 assert.equal(transitionResources(units,{kind:'ahaWishpower',unitId:'aha',amount:1,cap:18,threshold:8}).signals[0].kind,'ultimateReady');
 assert.equal(transitionResources(units,{kind:'silverWolfPunchline',unitId:'sw',amount:1,cap:300,threshold:60}).signals[0].kind,'ultimateReady');
 assert.ok(transitionResources(units,{kind:'ahaWishpower',unitId:'ev',amount:1,cap:18,threshold:8}).warning);
});

test('team roster linking handles aliases, explicit IDs and missing or ambiguous legacy names',async()=>{
 const {resolveTeamMembers,unresolvedTeamMembers}=await import(url('teamBuffs',{combatAdapter:adapter}));
 const roster=[{id:'ev',name:'Evanescia'},{id:'aha',name:'Aeon ★ Aha'},{id:'yao',name:'Yao Guang'}];
 const raw=['Evanescia','Aha',{id:'yao',name:'Old label'},'Huohuo'];
 assert.deepEqual(resolveTeamMembers(raw,roster).map(x=>x.id),['ev','aha','yao']);
 assert.deepEqual(unresolvedTeamMembers(raw,roster),['Huohuo']);
 assert.equal(resolveTeamMembers(['Aha'],[...roster,{id:'duplicate',name:'Aha'}]).length,0);
 assert.equal(resolveTeamMembers([{id:'missing',name:'Yao Guang'}],roster).length,0);
});

test('automatic ally profiles preserve identity, actual level and own modifiers; missing profile fails closed',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,certifiedBangerPoints:20,allyUnitId:'ally'};
 const profile={id:'ally',name:'Ally',characterId:'1505',element:'Physical',path:'Elation',level:80,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:80},{stat:'CRIT DMG',value:150}],baseStats:[],traceLevels:{},majorTraceParams:{},damageEffects:[],settings};
 const input={mechanicId:'yaoGreatBoon',characterId:'1502',skills:{'150204':{params:[[.2]]}},traceLevels:{'150204':1},settings,teammateProfiles:{ally:profile}};
 const seq=buildMechanicSequence(input);
 assert.equal(seq.events[0].attackerUnitId,'ally');
 assert.equal(seq.events[0].useCasterElationFloor,true);
 const args={sequence:seq,stats:[{stat:'Elation',value:200},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:0}],enemy:scenario,settings,attackerProfiles:{ally:profile}};
 const res=evaluateMechanicSequence(args);
 assert.equal(res.rows.length,1);
 assert.ok(res.inspectedTotal>0);
 assert.equal(evaluateMechanicSequence({...args,attackerProfiles:{}}).rows.length,0);
 assert.equal(buildMechanicSequence({...input,teammateProfiles:{}}).events.length,0);
 assert.equal(evaluateMechanicSequence({...args,attackerProfiles:{ally:{...profile,level:70}}}).rows.length,0);
});
test('Trailblazer automatic trigger uses ally recorded multi-hit skill, fixed points, and targeted CRIT DMG once',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,allyUnitId:'yao'};
 const profile={id:'yao',name:'Yao',characterId:'1502',element:'Physical',path:'Elation',level:80,stats:[{stat:'Elation',value:200},{stat:'CRIT Rate',value:80},{stat:'CRIT DMG',value:120}],baseStats:[],traceLevels:{'150220':1},majorTraceParams:{},damageEffects:[],settings};
 const seq=buildMechanicSequence({mechanicId:'tb8009Ultimate',characterId:'8009',skills:{'800903':{params:[[.5,3,.5,10,20,5]]},'150220':{params:[[1,.5,.16,3,5,.1]]}},traceLevels:{'800903':1},settings,teammateProfiles:{yao:profile}});
 assert.deepEqual(seq.events.map(e=>e.count),[1,5]);
 assert.ok(seq.events.every(e=>e.attackerUnitId==='yao'&&e.pointsOverride===20&&e.critDamageOverride===170&&e.source.characterId==='1502'));
});

test('Pearl next attack uses team size coefficient and inherited ally profile, not Pearl stats',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,allyUnitId:'ally',punchline:20};
 const ally={id:'ally',name:'Ally',characterId:'1505',element:'Physical',path:'Elation',level:80,stats:[{stat:'Elation',value:200},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}],baseStats:[],traceLevels:{},majorTraceParams:{},damageEffects:[],settings};
 const input={mechanicId:'pearlElationSkill',characterId:'1503',skills:{'150320':{params:[[.1,.15,.2,.4]]}},traceLevels:{'150320':1},settings,teammateProfiles:{ally}};
 for(const [n,coefficient] of [[1,10],[2,15],[3,20],[4,40],[5,40]]){
  const seq=buildMechanicSequence({...input,elationTeamCount:n});
  assert.equal(seq.events[0].coefficient,coefficient);
  assert.equal(seq.events[0].attackerUnitId,'ally');
  const enemy={...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false};
  const result=evaluateMechanicSequence({sequence:seq,stats:[{stat:'Elation',value:900}],enemy,settings,attackerProfiles:{ally}});
  const expected=7535.107*(coefficient/100)*3*(1+100/260)*.5*.9*1.5;
  assert.ok(Math.abs(result.inspectedTotal-expected)<.011);
 }
 assert.equal(buildMechanicSequence(input).events.length,0);
 assert.equal(buildMechanicSequence({...input,elationTeamCount:4,teammateProfiles:{}}).events.length,0);
});
test('Silver Wolf regular Elation Skill produces resource state, enhanced skill uses actual hit count',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true};
 const skills={'150620':{params:[[15]]},'150621':{params:[[.9,6]]}};
 const input={characterId:'1506',skills,traceLevels:{'150620':1,'150621':1},settings};
 const regular=buildMechanicSequence({...input,mechanicId:'sw999ElationSkill'});
 assert.equal(regular.events.length,0);assert.equal(regular.state[0].value,15);
 const enhanced=buildMechanicSequence({...input,mechanicId:'sw999EnhancedElation'});
 assert.equal(enhanced.events[0].count,6);assert.equal(enhanced.events[0].coefficient,90);
});

test('resource boundary dispatches automatic Fox and Fervor actions but never forces an Ultimate',async()=>{
 const {EMPTY_RESOURCES,resolveResourceBoundary}=await import(url('elationResources'));
 const units=[{id:'ev',characterId:'1505',resources:{...EMPTY_RESOURCES,accumulatedEnergy:230}},{id:'w',characterId:'1513',resources:{...EMPTY_RESOURCES,fervor:9}},{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES,wishpower:7}}];
 const fox=resolveResourceBoundary(units,{kind:'evanesciaEnergy',unitId:'ev',amount:15,maxEnergy:240,threshold:240,exchangeCap:100});
 assert.equal(fox.actions.length,1);assert.equal(fox.actions[0].mechanicId,'evanesciaFox');assert.equal(fox.actions[0].energyAccumulated,240);assert.equal(fox.units[0].resources.accumulatedEnergy,5);
 const wave=resolveResourceBoundary(units,{kind:'waveflairAttack',unitId:'w',amount:1,cap:30,threshold:10,fixedPunchline:20});
 assert.equal(wave.actions[0].fixedPunchline,20);assert.equal(wave.actions[0].fervor,10);
 const ready=resolveResourceBoundary(units,{kind:'ahaWishpower',unitId:'a',amount:1,cap:18,threshold:8});
 assert.equal(ready.signals[0].kind,'ultimateReady');assert.equal(ready.actions.length,0);
});
test('resource controls preserve Fervor until enhanced skill and enforce Godmode exit and threshold reset',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,controlResources}=await import(url('elationResources'));
 const wave={id:'w',characterId:'1513',resources:{...EMPTY_RESOURCES,fervor:12}};
 const trigger=controlResources(wave,EMPTY_CONTROL_STATE,{kind:'waveflairTriggered',threshold:10});
 assert.equal(trigger.accepted,true);assert.equal(trigger.unit.resources.fervor,12);
 assert.equal(controlResources(trigger.unit,trigger.state,{kind:'waveflairTriggered',threshold:10}).accepted,false);
 const used=controlResources(trigger.unit,trigger.state,{kind:'waveflairEnhancedUsed'});
 assert.equal(used.unit.resources.fervor,0);assert.equal(used.state.waveflairEnhancedReady,false);
 const sw={id:'s',characterId:'1506',resources:{...EMPTY_RESOURCES,mmr:65}};
 let current=controlResources(sw,EMPTY_CONTROL_STATE,{kind:'silverWolfUltimateRequested',threshold:60});
 assert.equal(current.state.godmode,true);
 assert.equal(controlResources(current.unit,current.state,{kind:'silverWolfUltimateRequested',threshold:60}).accepted,false);
 for(let i=0;i<3;i++)current=controlResources(current.unit,current.state,{kind:'silverWolfEnhancedBasicFinished',limit:3});
 assert.equal(current.state.godmode,false);assert.equal(current.unit.resources.mmr,0);
 const aha={id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES,wishpower:7}};
 const cross={kind:'ahaPunchlineCrossed',previous:39,current:40,threshold:40,gain:1,cap:18};
 const first=controlResources(aha,EMPTY_CONTROL_STATE,cross);
 assert.equal(first.unit.resources.wishpower,8);assert.equal(controlResources(first.unit,first.state,cross).accepted,false);
 const end=controlResources(first.unit,first.state,{kind:'ahaTurnEnded'});
 assert.equal(controlResources(end.unit,end.state,cross).accepted,true);
 assert.equal(controlResources(first.unit,first.state,{kind:'ahaUltimateRequested',cost:8}).unit.resources.wishpower,0);
 assert.equal(aha.resources.wishpower,7);
});

test('team resource ledger routes source Punchline, Aha threshold buff and Waveflair attack requests without recursion',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=(id,characterId,resources={})=>({id,characterId,resources:{...EMPTY_RESOURCES,...resources},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:39,units:[make('a','1511',{wishpower:7}),make('w','1513',{fervor:9}),make('s','1506',{mmr:59})]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},w:{characterId:'1513',params:[10,.4,.72,30,20,1,1]},s:{characterId:'1506',params:[60,240,.4,.004,3,.008]}};
 const r=advanceTeamResources(initial,{kind:'attack',unitId:'s'},talents);
 assert.equal(r.state.punchline,40);assert.equal(r.state.units[0].resources.wishpower,8);
 assert.deepEqual(r.buffs,[{unitId:'a',stat:'CRIT DMG',value:40,turns:3}]);
 assert.equal(r.actions.length,1);assert.equal(r.actions[0].unitId,'w');assert.equal(r.actions[0].fixedPunchline,20);
 assert.equal(r.state.units[1].control.waveflairEnhancedReady,true);
 assert.equal(r.state.units[2].resources.mmr,59);
 const s=advanceTeamResources(r.state,{kind:'punchlineGain',unitId:'s',amount:1},talents);
 assert.equal(s.state.units[2].resources.mmr,60);assert.equal(s.buffs.length,0);
 assert.equal(advanceTeamResources(s.state,{kind:'fixedPunchlineAction',points:20},talents).state.punchline,41);
 assert.equal(advanceTeamResources(s.state,{kind:'punchlineSpend',amount:42},talents).state.punchline,41);
 assert.equal(initial.punchline,39);assert.equal(initial.units[1].resources.fervor,9);
});
test('explicit Banger grants tick only on their owner boundary; Pearl indefinite cap and Waveflair extension',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 let state={punchline:0,units:[make('p','1503'),make('w','1513'),make('e','1505')]};
 const talents={p:{characterId:'1503',params:[.5,.6,50,.3,200]},e:{characterId:'1505',params:[1,.25,240,10,.2,.24,.16,.28]}};
 const step=e=>{const r=advanceTeamResources(state,e,talents);assert.deepEqual(r.warnings,[]);state=r.state;return r;};
 step({kind:'bangerGrant',unitId:'p',amount:60,duration:1});
 step({kind:'bangerGrant',unitId:'w',amount:10,duration:1});
 step({kind:'bangerGrant',unitId:'e',amount:120,duration:2,maxEnergy:240});
 assert.equal(state.units[0].resources.banger,50);assert.equal(state.units[0].bangerGrants[0].remainingTurns,null);
 assert.equal(state.units[1].bangerGrants[0].remainingTurns,2);
 assert.equal(state.units[2].resources.energy,100);assert.equal(state.units[2].resources.banger,120);
 step({kind:'turnEnded',unitId:'p'});assert.equal(state.units[1].resources.banger,10);
 step({kind:'turnEnded',unitId:'w'});step({kind:'turnEnded',unitId:'w'});
 assert.equal(state.units[1].resources.banger,0);assert.equal(state.units[0].resources.banger,50);
});

test('resource replay activates Aha CRIT DMG for each recipient and expires independently',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const unit=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:39,units:[unit('aha','1511'),unit('ev','1505')]};
 const talents={aha:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const packet={label:'hit',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'};
 const hit=id=>({kind:'hit',packet,attackerId:id,enemyId:'enemy'});
 const turn=id=>({kind:'resource',event:{kind:'turnEnded',unitId:id}});
 const steps=[hit('ev'),{kind:'resource',event:{kind:'punchlineGain',unitId:'ev',amount:1}},hit('ev'),turn('ev'),turn('ev'),hit('ev'),turn('ev'),hit('ev'),hit('aha')];
 const result=replayResourceEffects(initial,steps,talents);
 assert.deepEqual(result.warnings,[]);
 assert.deepEqual(result.replay.hits.map(h=>h.effects.filter(e=>e.status==='applied').map(e=>e.value)),[[],[40],[40],[],[40]]);
 const profile={stats:[{stat:'ATK',value:2000},{stat:'CRIT Rate',value:100},{stat:'CRIT DMG',value:100}],level:80};
 const damage=evaluateMechanicSequence({sequence:{title:'resource replay',events:[],notes:[]},stats:profile.stats,enemy:{...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,broken:false},settings:DEFAULT_MECHANIC_SETTINGS,timeline:result.timeline,attackerProfiles:{ev:profile,aha:profile}});
 assert.equal(damage.rows.length,5);
 assert.equal(damage.rows[1].average,damage.rows[2].average);
 assert.equal(damage.rows[0].average,damage.rows[3].average);
 assert.ok(Math.abs(damage.rows[1].average/damage.rows[0].average-1.2)<.0001);
 assert.equal(initial.punchline,39);
});
test('resource replay refreshes existing Aha buff instead of stacking and rejects duplicate clocks',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const initial={punchline:39,units:[{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const steps=[{kind:'punchlineGain',unitId:'a',amount:1},{kind:'turnEnded',unitId:'a'},{kind:'punchlineSpend',amount:1},{kind:'punchlineGain',unitId:'a',amount:1}].map(event=>({kind:'resource',event}));
 const result=replayResourceEffects(initial,[...steps,{kind:'turn',event:'turn_end',unitId:'a'}],talents);
 assert.equal(result.replay.active.length,1);assert.equal(result.replay.active[0].remaining,3);assert.equal(result.replay.active[0].snapshot,40);
 assert.equal(result.warnings.length,1);
});

test('bounded resource dispatch executes Fox then Waveflair, grants Fox Energy once, and activates Aha buff before later hits',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId,values={})=>({id,characterId,resources:{...EMPTY_RESOURCES,...values},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:39,units:[make('e','1505',{accumulatedEnergy:230}),make('w','1513',{fervor:9}),make('a','1511',{wishpower:7})]};
 const talents={e:{characterId:'1505',params:[1,.25,240,10,.2,.24,.16,.28]},w:{characterId:'1513',params:[10,.4,.72,30,20,1,1]},a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const steps=[{kind:'resource',event:{kind:'evanesciaEnergyGain',unitId:'e',amount:10,maxEnergy:240,duration:2}}];
 const options={profiles:{e:{characterId:'1505',enemyId:'enemy',maxEnergy:240,bangerDuration:2},w:{characterId:'1513',enemyId:'enemy'}},buildAction:(request)=>{
  const characterId=request.unitId==='e'?'1505':'1513';
  return [{label:request.mechanicId,kind:'elation',coefficient:100,count:1,element:'Physical',scalingStat:'none',target:'inspected',usingBanger:request.unitId==='e',pointsOverride:request.fixedPunchline,source:{characterId,formId:characterId,abilityId:characterId==='1505'?'150504':'151320',actionId:request.mechanicId,level:10}}];
 }};
 const result=replayResourceEffects(initial,steps,talents,[],options);
 assert.deepEqual(result.warnings,[]);
 assert.deepEqual(result.executed.map(x=>x.action.mechanicId),['evanesciaFox','waveflairFervor']);
 assert.equal(result.state.units[0].resources.energy,20);
 assert.equal(result.state.units[0].resources.accumulatedEnergy,10);
 assert.equal(result.state.units[0].resources.banger,20);
 assert.equal(result.state.units[0].bangerGrants.length,2);
 assert.equal(result.state.punchline,40);
 assert.equal(result.replay.hits[0].packet.pointsOverride,10);
 assert.equal(result.replay.hits[1].packet.pointsOverride,20);
 assert.deepEqual(result.replay.hits[0].effects,[]);
 assert.equal(result.replay.hits[1].effects[0].value,40);
 const limited=replayResourceEffects(initial,steps,talents,[],{...options,maxActions:1});
 assert.equal(limited.executed.length,1);assert.equal(limited.requests.length,2);assert.ok(limited.warnings.some(w=>w.includes('budget')));
 const missing=replayResourceEffects(initial,steps,talents,[],{...options,profiles:{}});
 assert.equal(missing.executed.length,0);assert.equal(missing.state.units[0].resources.energy,10);
 assert.equal(initial.units[0].resources.accumulatedEnergy,230);
 const explicit={...options,queueMode:'explicit'};
 const staged=replayResourceEffects(initial,steps,talents,[],explicit);
 assert.equal(staged.executed.length,0);assert.equal(staged.pendingActions.length,1);assert.equal(staged.complete,false);
 const head=staged.pendingActions[0].id;
 const wrong=replayResourceEffects(staged.state,[{kind:'dispatchSecondary',expectedId:'wrong'}],talents,staged.replay.active,explicit);
 assert.equal(wrong.executed.length,0);assert.equal(wrong.pendingActions[0].id,head);
 const resumed=replayResourceEffects(staged.state,[{kind:'dispatchSecondary',expectedId:head}],talents,staged.replay.active,explicit);
 assert.equal(resumed.executed[0].id,head);assert.equal(resumed.state.units[0].resources.energy,20);
 assert.equal(resumed.pendingActions.length,1);assert.notEqual(resumed.pendingActions[0].id,head);
 assert.equal(resumed.state.units[1].control.waveflairEnhancedReady,false);
 const drained=replayResourceEffects(resumed.state,[{kind:'dispatchSecondary',expectedId:resumed.pendingActions[0].id}],talents,resumed.replay.active,explicit);
 assert.equal(drained.complete,true,drained.warnings.join('; '));assert.equal(drained.pendingActions.length,0);assert.equal(drained.secondaryQueue.executedIds.length,2);
 assert.equal(drained.state.units[1].control.waveflairEnhancedReady,true);assert.equal(drained.state.units[1].resources.fervor,10);
 assert.equal(drained.replay.hits[0].packet.pointsOverride,20);
 const badFixed={...resumed.state,secondaryQueue:{...resumed.secondaryQueue,pending:resumed.pendingActions.map(e=>({...e,action:{...e.action,fixedPunchline:999}}))}};
 const blocked=replayResourceEffects(badFixed,[{kind:'dispatchSecondary'}],talents,resumed.replay.active,explicit);assert.equal(blocked.executed.length,0);assert.equal(blocked.pendingActions.length,1);
 const rankedProfile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:DEFAULT_MECHANIC_SETTINGS});
 const ranked={profiles:{e:rankedProfile('e','1505','Physical',{'150504':1}),w:rankedProfile('w','1513','Quantum',{'151304':1,'151320':1})},skills:{'150504':{params:[talents.e.params]},'151304':{params:[talents.w.params]},'151320':{params:[[.3,10,.09]]}}};
 const area=replayResourceEffects(staged.state,[{kind:'dispatchSecondary',expectedId:head,enemyIds:['enemy','add']}],talents,staged.replay.active,explicit,undefined,ranked);
 assert.equal(area.replay.hits.length,4);assert.deepEqual(area.replay.hits.map(x=>x.enemyId),['enemy','add','enemy','add']);assert.ok(area.replay.hits.every(x=>x.packet.isFollowUp));assert.equal(area.state.units[1].resources.fervor,10);
 const rejected=replayResourceEffects(area.state,[{kind:'dispatchSecondary',enemyIds:['enemy','add'],randomTargets:['enemy']}],talents,area.replay.active,explicit,undefined,ranked);assert.equal(rejected.executed.length,0);assert.equal(rejected.replay.hits.length,0);
 const allocated=replayResourceEffects(area.state,[{kind:'dispatchSecondary',enemyIds:['enemy','add'],randomTargets:Array.from({length:10},(_,i)=>i%2?'add':'enemy')}],talents,area.replay.active,explicit,undefined,ranked);
 assert.equal(allocated.complete,true,allocated.warnings.join('; '));assert.equal(allocated.replay.hits.length,12);assert.ok(allocated.replay.hits.every(x=>x.packet.pointsOverride===20));assert.equal(allocated.state.units[1].control.waveflairEnhancedReady,true);
 const retry=replayResourceEffects(staged.state,[{kind:'dispatchSecondary',expectedId:head}],talents,staged.replay.active,{...explicit,profiles:{}});
 assert.equal(retry.executed.length,0);assert.equal(retry.pendingActions[0].id,head);assert.deepEqual(retry.state,staged.state);
});

test('Loot Bean propagates to shared ledger, MMR and Aha timed buff; failed roll preserves chance',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const initial={punchline:39,units:[{id:'s',characterId:'1506',resources:{...EMPTY_RESOURCES,banger:10,mmr:59},control:{...EMPTY_CONTROL_STATE,godmode:true},bangerGrants:[{points:10,remainingTurns:2}]},{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES,wishpower:7},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const talents={s:{characterId:'1506',params:[60,240,.4,.004,3,.008]},a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const event={kind:'loot',unitId:'s',params:[60,0,.9,.2,.2,3,2],enemyCount:1,skillPointCap:5,startingSkillPoints:5,startingChance:1};
 const r=replayResourceEffects(initial,[{...event,attempt:{roll:.5,reward:'bean'}},{...event,attempt:{roll:.5}}],talents);
 assert.equal(r.complete,true);assert.equal(r.state.punchline,42);assert.equal(r.state.units[0].resources.mmr,62);assert.equal(r.state.units[1].resources.wishpower,8);assert.equal(r.lootStates.s.skillPoints,3);assert.equal(r.lootStates.s.chance,.2);assert.equal(r.replay.active.length,2);assert.equal(initial.punchline,39);
});

test('invalid starting Fox threshold does not create untracked Banger grants',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const initial={punchline:0,units:[{id:'ev',characterId:'1505',resources:{...EMPTY_RESOURCES,accumulatedEnergy:240},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const r=advanceTeamResources(initial,{kind:'bangerGrant',unitId:'ev',amount:10,duration:2,maxEnergy:240},{ev:{characterId:'1505',params:[1,.25,240,10]}});
 assert.ok(r.warnings.length);assert.deepEqual(r.state,initial);assert.equal(r.actions.length,0);
});

test('Ascended Path uses team-derived rank for Sparxie and Yao action multipliers',()=>{
 const base={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,ascendedPath:true};
 const sparxie={ascendedRank:1,mechanicId:'sparxieElationSkill',characterId:'1501',skills:{'150120':{params:[[.2,.6,2]]},'150129':{params:[[.15,10,1,8,.5],[.2,10,1,12,1.2]]}},traceLevels:{'150120':1,'150129':1},settings:base};
 const normal=buildMechanicSequence({...sparxie,settings:{...base,ascendedPath:false}});
 const ascended=buildMechanicSequence(sparxie);
 assert.deepEqual(ascended.events.map(e=>e.coefficient),normal.events.map(e=>e.coefficient*1.5));
 assert.deepEqual(buildMechanicSequence({...sparxie,ascendedRank:null,traceLevels:{'150120':1,'150129':2}}).events,normal.events);
 const yao=buildMechanicSequence({ascendedRank:1,mechanicId:'yaoGreatBoon',characterId:'1502',skills:{'150204':{params:[[.2]]},'150229':{params:[[.2,12,0,10]]}},traceLevels:{'150204':1,'150229':1},settings:base});
 assert.equal(yao.events[0].coefficient,24);
});
test('Ascended Evanescia enhancement gates coefficient boost while DEF ignore remains active',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,ascendedPath:true};
 const args={ascendedRank:1,mechanicId:'evanesciaUltimate',characterId:'1505',skills:{'150503':{params:[[1,2,.5]]},'150529':{params:[[.75,.1,60,480]]}},traceLevels:{'150503':1,'150529':1},settings};
 const normal=buildMechanicSequence(args);
 assert.equal(normal.events[0].coefficient,100);assert.equal(normal.events[0].defIgnoreBonus,10);
 const ready=buildMechanicSequence({...args,settings:{...settings,ascendedUltimateReady:true}});
 assert.equal(ready.events[0].coefficient,175);assert.equal(ready.events[1].coefficient,87.5);
});
test('Aha Faces of Elation stat bonuses are packet-local and affect expected damage',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,ascendedPath:true,certifiedBanger:true};
 const args={ascendedRank:1,mechanicId:'ahaBasic',characterId:'1511',skills:{'151101':{params:[[1]]},'151129':{params:[[.1,.3,.12]]}},traceLevels:{'151101':1,'151129':1},settings};
 const seq=buildMechanicSequence(args);
 assert.equal(seq.events[0].critRateBonus,12);assert.equal(seq.events[0].defIgnoreBonus,30);
 const stats=[{stat:'Elation',value:0},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}];
 const result=evaluateMechanicSequence({sequence:seq,stats,enemy:{...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false},settings});
 assert.ok(Math.abs(result.inspectedTotal-7535.107/1.7*.9*1.62)<.011);
 assert.equal(stats[1].value,50);
});

test('Aha E2 automatically selects enhanced Faces coefficients; stale trace ranks ignored',async()=>{
 const {resolveAscendedRank}=await import(url('mechanicSequences'));
 for(let e=0;e<=6;e++)assert.equal(resolveAscendedRank([{characterId:'1511',eidolons:e}]),e<2?1:2);
 for(const e of [null,undefined,'',true,-1,7,1.5,'invalid'])assert.equal(resolveAscendedRank([{characterId:'1511',eidolons:e}]),null);
 assert.equal(resolveAscendedRank([{characterId:'1505',eidolons:6}]),null);
 assert.equal(resolveAscendedRank([{characterId:'1511',eidolons:0},{characterId:'1511',eidolons:2}]),null);
 const args={mechanicId:'yaoGreatBoon',characterId:'1502',skills:{'150204':{params:[[.2]]},'150229':{params:[[.2,12,0,10],[.4,30,0,10]]}},traceLevels:{'150204':1,'150229':2},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,certifiedBanger:true,ascendedPath:true}};
 for(const [rank,coefficient] of [[null,20],[1,24],[2,28]])assert.equal(buildMechanicSequence({...args,ascendedRank:rank}).events[0].coefficient,coefficient);
});

test('Ascended team effects use derived rank and exact Waveflair composition',async()=>{
 const {getTeamAbilities,calculateTeamEffects}=await import(url('teamBuffs',{combatAdapter:adapter}));
 const data={characters:{'1511':{id:'1511',name:'Aha',path:'Elation'},'1513':{id:'1513',name:'Wave',path:'Elation',skill_trees:['1513102']},'1501':{id:'1501',name:'Sparxie',path:'Elation'},'8009':{id:'8009',name:'TB',path:'Elation'}},character_skills:{'150129':{name:'Hat Trick',params:[[.15,10,1,8,.5],[.2,10,1,12,1.2]]},'151329':{name:'Monte',params:[[0,.15,1,1],[0,.25,2,2]]},'800903':{name:'Ultimate',params:[[.5,3,.5,10,20,5]]},'800929':{name:'Plot Armor',params:[[.2,2,.2],[.3,3,.2]]}},character_skill_trees:{'1513102':{levels:[{promotion:4}],params:[[.8,2,25,1,.2]]}}};
 const a={id:'a',name:'Aha',gameCharacterId:'1511'},w={id:'w',name:'Wave',gameCharacterId:'1513',ascension:6,trace_levels:{'1513102':true}},s={id:'s',name:'Sparxie',gameCharacterId:'1501'},tb={id:'t',name:'TB',gameCharacterId:'8009',trace_levels:{'800903':1}};
 const context={ascendedRank:2,completeRoster:true};
 const wave=getTeamAbilities([a,w],data,[],context);
 assert.equal(calculateTeamEffects({targetId:'a',abilities:wave,data,casterStats:{}}).effects.find(x=>x.stat==='SPD%').value,25);
 assert.ok(!getTeamAbilities([a,w,s],data,[],context).some(x=>x.ascendedEffect==='wave_speed'));
 assert.ok(!getTeamAbilities([a,w],data,[],{...context,completeRoster:false}).some(x=>x.ascendedEffect));
 const saved=[{casterId:'t',skillId:'800903',level:1,enabled:true,targetUnitId:'a'}];
 const asc=getTeamAbilities([a,s,tb],data,saved,context);
 const result=calculateTeamEffects({targetId:'s',abilities:asc,data,casterStats:{}});
 assert.equal(result.damageEffects.find(x=>x.kind==='defIgnore').value,20);
 assert.equal(result.effects.find(x=>x.stat==='CRIT DMG').value,80);
 const base=calculateTeamEffects({targetId:'s',abilities:getTeamAbilities([a,s,tb],data,saved,{}),data,casterStats:{}});
 assert.equal(base.effects.length,0);assert.equal(base.damageEffects.length,0);
});

test('Ascended Waveflair follow-up classification requires eligible trace context',()=>{
 const args={mechanicId:'waveflairElationSkill',characterId:'1513',ascendedRank:1,traceLevels:{'151320':1},skills:{'151320':{params:[[.6,10,.18]]},'151329':{params:[[0,.15,1,1]]}},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,ascendedPath:true}};
 const yes=buildMechanicSequence({...args,waveflairAscendedTrace:true});
 assert.ok(yes.events.length>0);assert.ok(yes.events.every(e=>e.isFollowUp&&e.trigger==='follow_up'));
 assert.ok(buildMechanicSequence(args).events.every(e=>!e.isFollowUp));
});
test('Pearl Ascended retention samples explicit extra-turn gains',()=>{
 const args={mechanicId:'pearlElationSkill',characterId:'1503',ascendedRank:2,traceLevels:{'150320':1},skills:{'150320':{params:[[.1,.15,.2,.4]]},'150329':{params:[[75,.1,.1],[75,.2,.2]]}},settings:{...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,ascendedPath:true,pearlExtraBanger:50,pearlExtraPunchline:20}};
 const seq=buildMechanicSequence(args);
 assert.equal(seq.state.find(x=>x.label==='Party Trick cap').value,75);
 assert.equal(seq.state.find(x=>x.label==='Retained extra-turn Certified Banger').value,10);
 assert.equal(seq.state.find(x=>x.label==='Retained extra-turn Punchline').value,4);
});
test('Ascended Trailblazer Aha sequence uses highest Party Trick, enhanced multiplier and explicit True DMG share',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,ascendedPath:true,allyUnitId:'a',highestPartyTrick:100,tbTotalDamage:30000,enemyCount:3};
 const skills={'800903':{params:[[.5,3,.5,10,20,5]]},'800920':{params:[[8,.1,.3]]},'800929':{params:[[.2,2,.2]]},'151120':{params:[[.6,.2]]},'151129':{params:[[.1,.3,.12]]}};
 const args={mechanicId:'tb8009Ultimate',characterId:'8009',ascendedRank:1,traceLevels:{'800903':1,'800920':1},skills,settings,teammateProfiles:{a:{id:'a',name:'Aha',characterId:'1511',path:'Elation',element:'Quantum',stats:[{stat:'CRIT DMG',value:100}],traceLevels:{'151120':1},settings:DEFAULT_MECHANIC_SETTINGS,majorTraceParams:{},damageEffects:[],baseStats:[],level:80}}};
 const seq=buildMechanicSequence(args);
 assert.equal(seq.events[0].coefficient,30);assert.equal(seq.events[0].pointsOverride,100);assert.equal(seq.events[0].critDamageBonus,70);
 assert.equal(seq.events.find(e=>e.attackerUnitId==='a').critDamageOverride,170);
 const share=seq.events.find(e=>e.preMitigatedInput!==undefined);
 assert.equal(share.preMitigatedInput,30000);assert.ok(Math.abs(share.coefficient-20/3)<.01);
 assert.ok(!buildMechanicSequence({...args,settings:{...settings,tbTotalDamage:undefined}}).events.some(e=>e.preMitigatedInput!==undefined));
});

test('Ascended resource balances alias existing ledger and rank-specific generation is isolated',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources,readAscendedBalances}=await import(url('elationResources'));
 const make=(id,characterId,banger=0)=>({id,characterId,resources:{...EMPTY_RESOURCES,banger},control:{...EMPTY_CONTROL_STATE},bangerGrants:banger?[{points:banger,remainingTurns:null}]:[]});
 const initial={punchline:0,units:[make('a','1511'),make('s','1501',100),make('y','1502'),make('p','1503'),make('sw','1506')],ascended:{rank:2,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},p:{characterId:'1503',params:[.5,.6,50,.3,200]},sw:{characterId:'1506',params:[60,240,.4,.004,3,.008]}};
 const context={rank:2,ahaUnitId:'a',params:{'1501':[.2,10,1,12,1.2],'1502':[.4,30,0,10],'1503':[75,.2,.2],'1506':[999,.4,.4],'1511':[.1,.6,.2]}};
 let state=initial;
 const step=event=>{const r=advanceTeamResources(state,event,talents,context);assert.deepEqual(r.warnings,[]);state=r.state;return r;};
 step({kind:'ascendedStraightFire',unitId:'s'});assert.equal(state.punchline,10);
 step({kind:'ascendedYaoUltimate',unitId:'y',maxEnergy:120});assert.equal(state.units[2].resources.energy,30);assert.equal(state.punchline,20);
 step({kind:'bangerGrant',unitId:'p',amount:100,duration:1});assert.equal(state.units[3].resources.banger,75);
 step({kind:'bangerGrant',unitId:'sw',amount:200,duration:2});assert.equal(state.units[4].resources.mmr,80);
 step({kind:'ascendedInstantStart',unitId:'a',instantId:'i1',consumed:10});step({kind:'ascendedInstantRefund',unitId:'a',instantId:'i1'});
 assert.deepEqual(readAscendedBalances(state),{bliss:11,partyTrick:{a:0,s:100,y:0,p:75,sw:200},highestPartyTrick:200});
 assert.equal(initial.punchline,0);assert.equal(initial.units[4].resources.mmr,0);
 assert.ok(advanceTeamResources(state,{kind:'punchlineSpend',amount:1},talents).warnings.length);
});
test('Evanescia cumulative Party Trick threshold arms one nonstacking Ultimate enhancement',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const initial={punchline:0,units:[{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]},{id:'e',characterId:'1505',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}],ascended:{rank:1,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={e:{characterId:'1505',params:[1,.25,240,10,.2,.24,.16,.28]}};
 const context={rank:1,ahaUnitId:'a',params:{'1505':[.75,.1,60,480]}};
 const gain=amount=>({kind:'bangerGrant',unitId:'e',amount,duration:2,maxEnergy:240});
 let state=advanceTeamResources(initial,gain(479),talents,context).state;
 assert.equal(state.ascended.evanesciaProgress.e,479);assert.equal(state.ascended.evanesciaReady.e,undefined);
 state=advanceTeamResources(state,gain(1),talents,context).state;
 assert.equal(state.ascended.evanesciaReady.e,true);assert.equal(state.ascended.evanesciaProgress.e,0);
 state=advanceTeamResources(state,gain(480),talents,context).state;
 assert.equal(state.ascended.evanesciaReady.e,true);
 state=advanceTeamResources(state,{kind:'ascendedEvanesciaUltimate',unitId:'e'},talents,context).state;
 assert.equal(state.ascended.evanesciaReady.e,false);assert.deepEqual(initial.ascended.evanesciaProgress,{});
});

test('Ascended Instant refunds once and rejects replayed starts',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const initial={punchline:30,units:[{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}],ascended:{rank:1,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}},context={rank:1,ahaUnitId:'a',params:{'1511':[.1,.3,.12]}};
 const start={kind:'ascendedInstantStart',unitId:'a',instantId:'i',consumed:20},end={kind:'ascendedInstantRefund',unitId:'a',instantId:'i'};
 const started=advanceTeamResources(initial,start,talents,context);
 assert.equal(started.state.punchline,10);
 const ended=advanceTeamResources(started.state,end,talents,context);
 assert.equal(ended.state.punchline,12);
 for(const event of [start,end]){const rejected=advanceTeamResources(ended.state,event,talents,context);assert.ok(rejected.warnings.length);assert.equal(rejected.state.punchline,12);}
 assert.equal(initial.punchline,30);
});
test('Ascended overflow Energy is capped and restored without Banger conversion',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=(id,characterId,energy=0)=>({id,characterId,resources:{...EMPTY_RESOURCES,energy},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:0,units:[make('a','1511'),make('e','1505',230)],ascended:{rank:1,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={e:{characterId:'1505',params:[1,.25,240,10,.2,.24,.16,.28]}},context={rank:1,ahaUnitId:'a',params:{'1505':[.75,.1,60,480]}};
 const gained=advanceTeamResources(initial,{kind:'evanesciaEnergyGain',unitId:'e',amount:100,duration:2,maxEnergy:240},talents,context);
 assert.equal(gained.state.ascended.overflowEnergy.e,60);
 const spent={...gained.state,units:gained.state.units.map(u=>u.id==='e'?{...u,resources:{...u.resources,energy:0}}:u)};
 const restored=advanceTeamResources(spent,{kind:'ascendedEvanesciaUltimate',unitId:'e',maxEnergy:240},talents,context);
 assert.equal(restored.state.units[1].resources.energy,60);assert.equal(restored.state.units[1].resources.banger,100);assert.equal(restored.state.ascended.overflowEnergy.e,0);
});
test('Ascended Waveflair additional Fervor and Bliss gated by exact composition',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:0,units:[make('a','1511'),make('w','1513'),make('h','1217')],ascended:{rank:2,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},w:{characterId:'1513',params:[10,.4,.72,30,20,1,1]}};
 const context={rank:2,ahaUnitId:'a',params:{'1513':[0,.25,2,2]},completeRoster:true,elationUnitIds:['a','w'],waveflairTraceUnits:['w']};
 const event={kind:'attack',unitId:'h'};
 const r=advanceTeamResources(initial,event,talents,context);
 assert.equal(r.state.units[1].resources.fervor,3);assert.equal(r.state.punchline,3);
 const base=advanceTeamResources(initial,event,talents,{...context,completeRoster:false});
 assert.equal(base.state.units[1].resources.fervor,1);assert.equal(base.state.punchline,1);
});
test('Pearl retention floor does not duplicate existing holdings or extra turn completion',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:0,units:[make('a','1511'),make('p','1503')],ascended:{rank:2,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{}}};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}},context={rank:2,ahaUnitId:'a',params:{'1503':[75,.2,.2]}};
 const start={kind:'ascendedPearlTurnStart',unitId:'p',turnId:'p1',bangerGained:50,punchlineGained:20},end={kind:'ascendedPearlTurnEnd',unitId:'p',turnId:'p1'};
 const opened=advanceTeamResources(initial,start,talents,context);
 const untouched=advanceTeamResources(opened.state,end,talents,context);
 assert.equal(untouched.state.punchline,20);assert.equal(untouched.state.units[1].resources.banger,50);
 const spent={...opened.state,punchline:0,units:opened.state.units.map(u=>u.id==='p'?{...u,resources:{...u.resources,banger:0},bangerGrants:[]}:u)};
 const retained=advanceTeamResources(spent,end,talents,context);
 assert.equal(retained.state.punchline,4);assert.equal(retained.state.units[1].resources.banger,10);
 assert.ok(advanceTeamResources(retained.state,end,talents,context).warnings.length);
});

test('ranked resource action sampling overrides stale scenario values and preserves fixed point rules',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(url('elationResources'));
 const {sampleResourceSettings,buildResourceAction}=await import(url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')}));
 const make=(id,characterId,banger=0)=>({id,characterId,resources:{...EMPTY_RESOURCES,banger},control:{...EMPTY_CONTROL_STATE},bangerGrants:banger?[{points:banger,remainingTurns:null}]:[]});
 const state={punchline:37,units:[make('a','1511'),make('e','1505',80),make('w','1513',100)],ascended:{rank:1,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{e:true}}};
 const context={rank:1,ahaUnitId:'a',params:{}};
 const settings={...DEFAULT_MECHANIC_SETTINGS,punchline:999,certifiedBangerPoints:999,highestPartyTrick:999,ascendedUltimateReady:false,ascendedPath:false};
 const profile={id:'e',name:'Evanescia',characterId:'1505',path:'Elation',element:'Physical',level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels:{'150503':1,'150504':1},settings};
 const skills={'150503':{params:[[1,2,.5]]},'150504':{params:[[1,.25,240,10,.2,.24,.16,.28]]},'150529':{params:[[.75,.1,60,480]]}};
 const sampled=sampleResourceSettings(state,'e',settings,context);
 assert.equal(sampled.punchline,37);assert.equal(sampled.certifiedBangerPoints,80);assert.equal(sampled.highestPartyTrick,100);assert.equal(sampled.ascendedUltimateReady,true);
 const args={state,unitId:'e',mechanicId:'evanesciaUltimate',profiles:{e:profile},skills,context,maxEnergy:240};
 const sequence=buildResourceAction(args);
 assert.equal(sequence.events[0].coefficient,175);
 assert.ok(sequence.events.filter(e=>e.kind==='elation').every(e=>e.pointsOverride===240));
 assert.ok(sequence.events.some(e=>e.kind==='elation'));
 assert.equal(buildResourceAction({...args,context:undefined}),null);
 assert.equal(buildResourceAction({...args,unitId:'missing'}),null);
 assert.equal(settings.punchline,999);
 const normal=sampleResourceSettings({...state,ascended:undefined},'e',settings);
 assert.equal(normal.ascendedPath,false);assert.equal(normal.ascendedUltimateReady,false);assert.equal(normal.highestPartyTrick,undefined);
});
test('ranked replay samples before enhancement consumption and does not mutate saved settings',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:37,units:[make('a','1511'),make('e','1505')],ascended:{rank:1,ahaUnitId:'a',evanesciaProgress:{},evanesciaReady:{e:true}}};
 const context={rank:1,ahaUnitId:'a',params:{'1505':[.75,.1,60,480]}};
 const profile={id:'e',name:'Evanescia',characterId:'1505',path:'Elation',element:'Physical',level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels:{'150503':1},settings:{...DEFAULT_MECHANIC_SETTINGS,ascendedUltimateReady:false}};
 const ranked={profiles:{e:profile},skills:{'150503':{params:[[1,2,.5]]},'150529':{params:[[.75,.1,60,480]]}}};
 const action={kind:'rankedAction',unitId:'e',mechanicId:'evanesciaUltimate',enemyId:'boss'};
 const r=replayResourceEffects(initial,[action,{kind:'resource',event:{kind:'ascendedEvanesciaUltimate',unitId:'e'}},action],{},[],undefined,context,ranked);
 assert.deepEqual(r.warnings,[]);
 assert.equal(r.timeline.filter(x=>x.kind==='hit')[0].packet.coefficient,175);
 assert.equal(r.timeline.filter(x=>x.kind==='hit')[2].packet.coefficient,100);
 assert.equal(r.state.ascended.evanesciaReady.e,false);assert.equal(initial.ascended.evanesciaReady.e,true);
});

test('Faces lifecycle uses Aha own turn starts, refreshes and restores normal resource balances',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources,readAscendedBalances}=await import(url('elationResources'));
 const make=(id,characterId,resources={},bangerGrants=[])=>({id,characterId,resources:{...EMPTY_RESOURCES,...resources},control:{...EMPTY_CONTROL_STATE},bangerGrants});
 const initial={punchline:50,units:[make('a','1511',{wishpower:16}),make('p','1503',{banger:50},[{points:50,remainingTurns:null}]),make('sw','1506',{mmr:300})]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},p:{characterId:'1503',params:[.5,.6,50,.3,200]},sw:{characterId:'1506',params:[60,240,.4,.004,3,.008]}};
 const context={rank:2,ahaUnitId:'a',params:{'1511':[.1,.6,.2],'1503':[75,.2,.2],'1506':[999,.4,.4]}};
 const cast={kind:'ahaUltimateActivated',unitId:'a',params:[8,2,5,.6,.2,3]};
 let state=initial;
 const step=event=>{const result=advanceTeamResources(state,event,talents,context);assert.deepEqual(result.warnings,[]);state=result.state;return result;};
 assert.equal(step(cast).facesTransition.kind,'activated');assert.equal(state.units[0].resources.wishpower,8);assert.equal(state.ascended.remainingTurns,3);
 step({kind:'turnStarted',unitId:'p'});step({kind:'turnEnded',unitId:'a'});assert.equal(state.ascended.remainingTurns,3);
 step({kind:'turnStarted',unitId:'a'});assert.equal(state.ascended.remainingTurns,2);
 step({kind:'bangerGrant',unitId:'p',amount:25,duration:1});
 step({kind:'bangerGrant',unitId:'sw',amount:100,duration:2});assert.equal(state.units[2].resources.mmr,340);
 assert.equal(step(cast).facesTransition.kind,'refreshed');assert.equal(state.ascended.remainingTurns,3);assert.equal(state.units[0].resources.wishpower,0);
 assert.equal(readAscendedBalances(state).bliss,50);
 for(let i=0;i<2;i++)step({kind:'turnStarted',unitId:'a'});
 assert.equal(state.ascended.remainingTurns,1);
 assert.equal(step({kind:'turnStarted',unitId:'a'}).facesTransition.kind,'expired');
 assert.equal(readAscendedBalances(state),null);assert.equal(state.punchline,50);assert.equal(state.units[1].resources.banger,50);assert.equal(state.units[2].resources.mmr,300);
 assert.ok(advanceTeamResources(state,cast,talents,context).warnings.length);
 assert.equal(initial.units[0].resources.wishpower,16);
});
test('ranked Aha Ultimate activates Faces before its damage and rejects unaffordable cast',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const initial={punchline:20,units:[{id:'a',characterId:'1511',resources:{...EMPTY_RESOURCES,wishpower:8},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const context={rank:1,ahaUnitId:'a',params:{'1511':[.1,.3,.12]}};
 const profile={id:'a',name:'Aha',characterId:'1511',path:'Elation',element:'Quantum',level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels:{'151103':1},settings:DEFAULT_MECHANIC_SETTINGS};
 const ranked={profiles:{a:profile},skills:{'151103':{params:[[8,2,5,.6,.2,3]]},'151129':{params:[[.1,.3,.12]]}}};
 const action={kind:'rankedAction',unitId:'a',mechanicId:'ahaUltimate',enemyId:'boss'};
 const r=replayResourceEffects(initial,[action,action],talents,[],undefined,context,ranked);
 assert.equal(r.facesTransitions.length,1);assert.equal(r.facesTransitions[0].transition.actionAdvance,20);
 assert.equal(r.timeline.filter(x=>x.kind==='hit').length,2);assert.equal(r.timeline.find(x=>x.kind==='hit').packet.defIgnoreBonus,30);assert.equal(r.timeline.find(x=>x.kind==='hit').packet.critRateBonus,12);
 assert.equal(r.state.units[0].resources.wishpower,0);assert.ok(r.warnings.length);assert.equal(initial.ascended,undefined);
});

test('Faces team DEF ignore activates, refreshes without stacking, and expires at identified own turn starts',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId,wishpower=0)=>({id,characterId,resources:{...EMPTY_RESOURCES,wishpower},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:20,units:[make('a','1511',16),make('s','1501'),make('h','1217')]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const context={rank:2,ahaUnitId:'a',params:{'1511':[.1,.6,.2],'1501':[.2,10,1,12,1.2]}};
 const cast={kind:'resource',event:{kind:'ahaUltimateActivated',unitId:'a',params:[8,2,5,.6,.2,3]}};
 const turn=(unitId,turnId)=>({kind:'resource',event:{kind:'turnStarted',unitId,turnId}});
 const hit={kind:'hit',attackerId:'h',enemyId:'boss',packet:{label:'Test hit',kind:'direct',coefficient:100,count:1,element:'Wind',scalingStat:'ATK',target:'inspected',order:0}};
 const r=replayResourceEffects(initial,[hit,cast,hit,turn('a','1'),turn('a','1'),cast,hit,turn('h','1'),turn('a','2'),turn('a','3'),hit,turn('a','4'),hit],talents,[],undefined,context);
 const values=r.replay.hits.map(h=>h.effects.filter(e=>e.definition.id==='faces:sparxie-def'&&e.status==='applied').map(e=>e.value));
 assert.deepEqual(values,[[],[20],[20],[20],[]]);
 assert.equal(r.facesTransitions.length,3);assert.equal(r.state.ascended,undefined);
 assert.ok(r.warnings.some(x=>x.includes('duplicate turn-start')));
 assert.equal(r.replay.active.filter(x=>x.definition.id==='faces:sparxie-def').length,0);
 assert.equal(initial.units[0].resources.wishpower,16);
});
test('Faces Waveflair SPD is scoped to qualified roster and removed without clearing unrelated buffs',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:0,units:[make('a','1511'),make('w','1513')],ascended:{rank:1,ahaUnitId:'a',remainingTurns:1,evanesciaProgress:{},evanesciaReady:{}}};
 const context={rank:1,ahaUnitId:'a',params:{'1513':[0,.15,1,1]},completeRoster:true,elationUnitIds:['a','w'],waveflairTraceUnits:['w']};
 const hit={kind:'hit',attackerId:'a',enemyId:'boss',packet:{label:'Test hit',kind:'direct',coefficient:100,count:1,element:'Quantum',scalingStat:'ATK',target:'inspected',order:0}};
 const r=replayResourceEffects(initial,[hit,{kind:'resource',event:{kind:'turnStarted',unitId:'a',turnId:'1'}},hit],{},[],undefined,context);
 assert.deepEqual(r.replay.hits.map(h=>h.effects.filter(e=>e.definition.id==='faces:waveflair-spd').map(e=>e.value)),[[15],[]]);
 const rejected=replayResourceEffects(initial,[hit],{},[],undefined,{...context,completeRoster:false});
 assert.equal(rejected.replay.hits[0].effects.length,0);
});

test('Aha Instant snapshots consumed points, executes selected participants in order and always finishes with Aha',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:50,units:[make('a','1511'),make('e','1505')],ascended:{rank:1,ahaUnitId:'a',remainingTurns:2,evanesciaProgress:{},evanesciaReady:{}}};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const context={rank:1,ahaUnitId:'a',params:{'1511':[.1,.3,.12],'1505':[.75,.1,60,480]}};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:{...DEFAULT_MECHANIC_SETTINGS,punchline:999,instantDamage:99999}});
 const ranked={profiles:{a:profile('a','1511','Quantum',{'151120':1}),e:profile('e','1505','Physical',{'150520':1})},skills:{'151120':{params:[[.6,.2]]},'151129':{params:[[.1,.3,.12]]},'150520':{params:[[.4]]},'150529':{params:[[.75,.1,60,480]]}}};
 const action={kind:'ahaInstant',instantId:'i1',ahaUnitId:'a',participants:[],consumed:40,enemyId:'boss',enemyCount:2};
 const r=replayResourceEffects(initial,[action,action],talents,[],undefined,context,ranked);
 assert.equal(r.instants.length,1);assert.deepEqual(r.instants[0].participants,['a']);
 assert.equal(r.instants[0].shareCoefficient,20);
 const hits=r.timeline.filter(x=>x.kind==='hit');assert.equal(hits.length,1);assert.equal(hits[0].packet.pointsOverride,40);assert.equal(hits[0].instantEligible,false);
 assert.equal(r.state.punchline,14);assert.equal(r.state.units[0].resources.wishpower,1);assert.ok(r.warnings.length);assert.equal(initial.punchline,50);
 const invalid=replayResourceEffects(initial,[{...action,participants:['missing']}],talents,[],undefined,context,ranked);
 assert.equal(invalid.state.punchline,50);assert.equal(invalid.instants.length,0);
 const normal=replayResourceEffects({...initial,ascended:undefined},[action],talents,[],undefined,context,ranked);
 assert.equal(normal.state.punchline,10);assert.equal(normal.instants.length,1);
});

test('Instant mixed participants: regular SW MMR, Woe before hits, enhanced Waveflair and atomic rejection',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const a=make('a','1511'),s=make('s','1506'),y=make('y','1502'),w=make('w','1513'),p=make('p','1503');
 a.resources.wishpower=7;s.resources.mmr=50;w.resources.fervor=3;w.control.waveflairEnhancedReady=true;
 const initial={punchline:50,units:[a,s,y,w,p]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},s:{characterId:'1506',params:[60,240,.2,.002,3,.004]}};
 const profile=(unit,element,traceLevels)=>({id:unit.id,name:unit.id,characterId:unit.characterId,path:'Elation',element,level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:{...DEFAULT_MECHANIC_SETTINGS,punchline:999,instantDamage:99999}});
 const ranked={profiles:{a:profile(a,'Quantum',{'151120':1}),s:profile(s,'Imaginary',{'150620':1,'150621':1}),y:profile(y,'Physical',{'150220':1}),w:profile(w,'Quantum',{'151321':1}),p:profile(p,'Ice',{'150320':1})},skills:{'151120':{params:[[.3,.2]]},'150620':{params:[[15]]},'150621':{params:[[.45,6]]},'150220':{params:[[1,.5,.16,3,5,.1]]},'151321':{params:[[.3,.105,10,.09]]},'150320':{params:[[.05,.075,.1,.2]]}}};
 const step={kind:'ahaInstant',instantId:'mix',ahaUnitId:'a',participants:['a','s','y','w'],consumed:40,enemyId:'boss',enemyCount:1};
 const r=replayResourceEffects(initial,[step],talents,[],undefined,undefined,ranked);
 assert.equal(r.complete,true,r.warnings.join('; '));assert.deepEqual(r.instants[0].participants,['s','y','w','a']);
 assert.equal(r.state.units[1].resources.mmr,65);assert.equal(r.state.units[3].resources.fervor,0);assert.equal(r.state.units[3].control.waveflairEnhancedReady,false);
 assert.deepEqual(r.signals.map(x=>x.signal.unitId),['s','a']);
 const hits=r.timeline.filter(x=>x.kind==='hit');assert.deepEqual(hits.map(h=>h.attackerId),['y','y','w','w','w','a']);
 assert.ok(hits.every(h=>h.packet.pointsOverride===40));assert.equal(hits.at(-1).instantEligible,false);
 assert.ok(r.replay.hits.every(h=>h.effects.some(e=>e.status==='applied'&&e.definition.id==='150220:woe'&&e.value===16)));
 assert.equal(r.replay.hits.filter(h=>h.attackerId==='w').length,14);
 assert.equal(initial.units[1].resources.mmr,50);assert.equal(initial.units[3].resources.fervor,3);
 const bad=replayResourceEffects(initial,[{...step,participants:['s','y','w','p']}],talents,[],undefined,undefined,{...ranked,skills:{...ranked.skills,'150320':{params:[]}}});
 assert.equal(bad.complete,false);assert.deepEqual(bad.state,initial);assert.equal(bad.timeline.length,0);assert.equal(bad.signals.length,0);assert.equal(bad.instants.length,0);
 const missing={...ranked,skills:{...ranked.skills,'150220':{params:[[1,.5,.16,3]]}}};
 const incomplete=replayResourceEffects(initial,[step],talents,[],undefined,undefined,missing);
 assert.equal(incomplete.complete,false);assert.deepEqual(incomplete.state,initial);assert.equal(incomplete.timeline.length,0);
 const god={...initial,units:initial.units.map(u=>u.id==='s'?{...u,control:{...u.control,godmode:true}}:u)};
 const enhanced=replayResourceEffects(god,[{...step,participants:['s']}],talents,[],undefined,undefined,ranked);
 assert.equal(enhanced.complete,true,enhanced.warnings.join('; '));assert.deepEqual(enhanced.lootResetPending,['s']);assert.equal(enhanced.replay.hits.filter(h=>h.attackerId==='s').length,6);
 assert.equal(enhanced.state.units[1].resources.mmr,50);
 ranked.profiles.s.majorTraceParams={'1506102':[20,40,20,20]};
 for(const [consumed,bonus] of [[19,0],[20,20],[39,20],[40,40]]){
  for(const state of [initial,god]){
   const result=replayResourceEffects(state,[{...step,consumed,participants:['s']}],talents,[],undefined,undefined,ranked);
   assert.equal(result.complete,true,result.warnings.join(', '));
   assert.equal(result.state.units[1].resources.mmr,50+bonus+(state===initial?15:0));
  }
 }
});

test('Instant Pearl charges are delayed, per recipient, once per explicit attack and atomic',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:50,units:[make('a','1511'),make('p','1503'),make('e','1505')]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]},e:{characterId:'1505',params:[.5,.125,240,10,.2,.12,.08,.14]}};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:{...DEFAULT_MECHANIC_SETTINGS,punchline:999}});
 const ranked={profiles:{a:profile('a','1511','Quantum',{'151120':1}),p:profile('p','1503','Ice',{'150320':1}),e:profile('e','1505','Physical',{'150520':1,'150504':1})},skills:{'151120':{params:[[.3,.2]]},'150320':{params:[[.05,.075,.1,.2]]},'150520':{params:[[5,.55]]},'150504':{params:[[.5,.125,240,10,.2,.12,.08,.14]]}},instantResourceProfiles:{e:{maxEnergy:120,bangerDuration:2}}};
 const step={kind:'ahaInstant',instantId:'pearl',ahaUnitId:'a',participants:['p','e'],consumed:40,enemyId:'boss',enemyCount:1};
 const attack={kind:'pearlNextAttack',attackId:'atk1',unitId:'e',enemyId:'boss'};
 const r=replayResourceEffects(initial,[step,attack,{...attack,attackId:'atk2'}],talents,[],undefined,undefined,ranked);
 assert.equal(r.complete,true,r.warnings.join('; '));assert.deepEqual(r.instants[0].participants,['p','e','a']);
 assert.equal(r.state.units[2].resources.banger,5);assert.equal(r.state.units[2].resources.energy,5);assert.equal(r.state.units[2].resources.accumulatedEnergy,5);
 assert.deepEqual(r.state.units[2].bangerGrants,[{points:5,remainingTurns:2}]);
 assert.equal(r.pearlCharges.length,2);assert.ok(r.pearlCharges.every(c=>c.recipientId!=='e'));
 const hits=r.timeline.filter(x=>x.kind==='hit');assert.deepEqual(hits.map(h=>h.attackerId),['e','a','e']);
 assert.equal(hits[2].packet.coefficient,10);assert.equal(hits[2].packet.pointsOverride,10);assert.equal(hits[2].instantEligible,false);
 assert.equal(initial.units[2].resources.banger,0);
 const invalid=replayResourceEffects(initial,[step],talents,[],undefined,undefined,{...ranked,instantResourceProfiles:{}});
 assert.equal(invalid.complete,false);assert.deepEqual(invalid.state,initial);assert.equal(invalid.pearlCharges.length,0);assert.equal(invalid.timeline.length,0);
 const dup=replayResourceEffects(initial,[step,attack,attack],talents,[],undefined,undefined,ranked);
 assert.equal(dup.complete,false);assert.equal(dup.timeline.filter(h=>h.kind==='hit').length,3);
 const threshold={...initial,units:initial.units.map(u=>u.id==='e'?{...u,resources:{...u.resources,accumulatedEnergy:238}}:u)};
 const fox=replayResourceEffects(threshold,[step],talents,[],undefined,undefined,ranked);
 assert.equal(fox.state.units[2].resources.accumulatedEnergy,3);assert.equal(fox.pendingActions.length,1);assert.equal(fox.pendingActions[0].action.mechanicId,'evanesciaFox');assert.equal(fox.complete,false);
 const options={queueMode:'explicit',profiles:{},buildAction:()=>[]};
 const inlineStep={...step,instantId:'inline',participants:['e'],inlineFox:true};
 const inline=replayResourceEffects(threshold,[inlineStep],talents,[],options,undefined,ranked);
 assert.equal(inline.complete,true,inline.warnings.join('; '));assert.equal(inline.executed.length,1);assert.equal(inline.pendingActions.length,0);
 assert.equal(inline.state.units[2].resources.accumulatedEnergy,13);assert.equal(inline.state.units[2].resources.banger,15);
 assert.equal(inline.instantGroups[0].complete,true);assert.deepEqual(inline.replay.hits.map(h=>h.attackerId),['e','e','e','a']);
 assert.equal(inline.replay.hits[1].packet.isFollowUp,true);assert.equal(inline.replay.hits[2].packet.pointsOverride,5);
 const traced={...ranked,profiles:{...ranked.profiles,e:{...ranked.profiles.e,majorTraceParams:{'1505102':[.12,3]},settings:{...ranked.profiles.e.settings,foxVulnerability:true}}}};
 const turn={kind:'turn',event:'turn_end',unitId:'boss'};
 const runFox=(turns)=>replayResourceEffects(threshold,[inlineStep,...Array(turns).fill(turn)],talents,[],options,undefined,traced);
 const active=runFox(2);
 assert.deepEqual(active.warnings,[]);
 assert.equal(active.replay.hits[1].packet.vulnerabilityBonus,undefined);
 assert.equal(active.replay.hits[2].effects.length,0);
 assert.equal(active.replay.hits[3].effects[0].value,12);
 assert.equal(active.replay.active[0].remaining,1);assert.equal(runFox(3).replay.active.length,0);
 const duplicate=replayResourceEffects({...inline.state,punchline:50},[inlineStep],talents,[],options,undefined,ranked);assert.equal(duplicate.timeline.length,0);assert.equal(duplicate.complete,false);
 const unsupported=replayResourceEffects(threshold,[{...step,inlineFox:true}],talents,[],options,undefined,ranked);
 assert.equal(unsupported.instants.length,0);assert.equal(unsupported.executed.length,0);assert.equal(unsupported.timeline.length,0);assert.equal(unsupported.state.punchline,50);
});

test('Scoped Instant tally allocates actual heterogeneous enemy hits and never mixes consecutive Instants',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:80,units:[make('a','1511'),make('y','1502')]};
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:0}],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:DEFAULT_MECHANIC_SETTINGS});
 const ranked={profiles:{a:profile('a','1511','Quantum',{'151120':1}),y:profile('y','1502','Physical',{'150220':1})},skills:{'151120':{params:[[.3,.2]]},'150220':{params:[[1,.5,.16,3,5,.1]]}}};
 const step={kind:'ahaInstant',instantId:'one',ahaUnitId:'a',participants:['y'],consumed:40,enemyId:'boss',enemyCount:2,enemyIds:['boss','add'],randomTargets:{y:['boss','boss','boss','add','add']}};
 const replay=replayResourceEffects(initial,[step,{...step,instantId:'two',participants:[],randomTargets:{}}],talents,[],undefined,undefined,ranked);
 assert.equal(replay.complete,true,replay.warnings.join('; '));assert.deepEqual(replay.instantGroups.map(g=>g.expectedHits),[9,2]);
 const enemy={...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false};
 const args={sequence:{title:'replay',notes:[],events:[]},stats:[],enemy,settings:DEFAULT_MECHANIC_SETTINGS,timeline:replay.timeline,attackerProfiles:ranked.profiles,enemyProfiles:{boss:enemy,add:{...enemy,enemyRes:20}},instantGroups:replay.instantGroups};
 const result=evaluateMechanicSequence(args);
 assert.equal(result.instantTallies.length,2);assert.ok(result.instantTallies.every(x=>x.complete));
 // 0.5 area + 3x0.1 on boss; 0.5 + 2x0.1 on add.
 const base=7535.107*2*(1+40*5/280)*.5*.9*1.16;
 const expected=base*(.8+.7*.8);
 assert.ok(Math.abs(result.instantTallies[0].eligibleDamage-expected)<.02);
 assert.equal(result.instantTallies[1].eligibleDamage,0);
 assert.deepEqual(result.rows.map(x=>x.instantId),[...Array(11).fill('one'),...Array(4).fill('two')]);
 const shares=result.rows.filter(x=>x.kind==='true');assert.equal(shares.length,4);
 assert.deepEqual(shares.map(x=>x.enemyId),['boss','add','boss','add']);
 assert.ok(Math.abs(shares[0].average-expected*.1)<.02);assert.equal(shares[0].average,shares[1].average);assert.equal(shares[2].average,0);
 const hitSteps=replay.timeline.filter(x=>x.kind==='hit');
 const duplicateHit=evaluateMechanicSequence({...args,timeline:replay.timeline.map(x=>x.kind==='hit'&&x.instantId==='one'&&x.instantHitIndex===1?{...x,instantHitIndex:0}:x)});
 assert.equal(duplicateHit.instantTallies[0].complete,false);
 const outcomes={one:[true,...Array(8).fill(false)],two:[false,false]};
 const critProfile={...ranked.profiles.y,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}]};
 const explicit=evaluateMechanicSequence({...args,attackerProfiles:{...ranked.profiles,y:critProfile},instantCritOutcomes:outcomes});
 assert.equal(explicit.instantTallies[0].mode,'explicit');assert.equal(explicit.instantTallies[0].complete,true);
 assert.ok(Math.abs(explicit.instantTallies[0].eligibleDamage-(expected+base*.5))<.02);
 assert.equal(explicit.rows[0].resolvedDamage,Math.round(base*100)/100);
 const impossible=evaluateMechanicSequence({...args,instantCritOutcomes:outcomes});assert.equal(impossible.instantTallies[0].complete,false);
 const short=evaluateMechanicSequence({...args,instantCritOutcomes:{one:[false]}});assert.equal(short.instantTallies[0].complete,false);
 const extra=evaluateMechanicSequence({...args,instantCritOutcomes:{unknown:[false]}});assert.ok(extra.instantTallies.every(x=>!x.complete));
 const altered=evaluateMechanicSequence({...args,timeline:replay.timeline.map(x=>x.kind==='hit'&&x.instantId==='one'&&x.instantHitIndex===0?{...x,packet:{...x.packet,coefficient:99}}:x)});
 assert.equal(altered.instantTallies[0].complete,false);
 const orphan=evaluateMechanicSequence({...args,timeline:[...replay.timeline,{...hitSteps[0],instantId:'orphan'}]});assert.ok(orphan.instantTallies.every(x=>!x.complete));
 const incompleteResource=evaluateMechanicSequence({...args,resourceReplayComplete:false});assert.ok(incompleteResource.instantTallies.every(x=>!x.complete));
 const missingStats=evaluateMechanicSequence({...args,attackerProfiles:{...ranked.profiles,y:{...ranked.profiles.y,stats:[]}}});assert.equal(missingStats.instantTallies[0].complete,false);
 const elemental=evaluateMechanicSequence({...args,enemyProfiles:{boss:{...enemy,resByElement:{Physical:20,Quantum:0}},add:{...enemy,enemyRes:20}}});
 assert.ok(Math.abs(elemental.instantTallies[0].eligibleDamage-base*(.8*.8+.7*.8))<.02);
 const debuff={kind:'vulnerability',value:25,source:'synthetic enemy debuff',target:'enemy'};
 const perEnemy=evaluateMechanicSequence({...args,enemyEffectsById:{add:[debuff]}});
 assert.ok(Math.abs(perEnemy.instantTallies[0].eligibleDamage-base*(.8+.7*.8*(1.41/1.16)))<.02);
 const ambiguous=evaluateMechanicSequence({...args,effects:[debuff]});assert.ok(ambiguous.instantTallies.every(x=>!x.complete));
 const absent=evaluateMechanicSequence({...args,enemyProfiles:{boss:enemy}});assert.ok(absent.instantTallies.every(x=>!x.complete));assert.equal(absent.rows.filter(x=>x.kind==='true').length,0);
 const duplicate=evaluateMechanicSequence({...args,instantGroups:[...replay.instantGroups,replay.instantGroups[0]]});assert.equal(duplicate.rows.filter(x=>x.kind==='true').length,0);
 const rejected=replayResourceEffects(initial,[{...step,randomTargets:{y:['boss']}}],talents,[],undefined,undefined,ranked);
 assert.equal(rejected.instants.length,0);assert.deepEqual(rejected.state,initial);
 const legacy=replayResourceEffects(initial,[{...step,enemyIds:undefined,randomTargets:undefined}],talents,[],undefined,undefined,ranked);
 assert.equal(legacy.instantGroups[0].complete,false);
});

test('Shared SP conservation across caps, balances, Thrill, costs and refunds',async()=>{
 const {advanceTeamResources,EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(url('elationResources'));
 const unit={id:'x',characterId:'1501',resources:EMPTY_RESOURCES,control:EMPTY_CONTROL_STATE,bangerGrants:[]};
 for(const cap of [1,3,5])for(let balance=0;balance<=cap;balance++)for(const thrill of [0,1,3]){
  for(const spend of [0,1,2,4,8])for(const gain of [0,1,6])for(const useThrill of [true,false]){
   const initial={units:[unit],punchline:0,skillPoints:{cap,balance,thrill:{x:thrill},transactions:{}}};
   const event={kind:'skillPointChange',unitId:'x',eventId:'cost',spend,gain,useThrill};
   const result=advanceTeamResources(initial,event,{});
   const offset=useThrill?Math.min(thrill,spend):0;
   if(spend>balance+offset){
    assert.ok(result.warnings.length);
    assert.deepEqual(result.state,initial);
    continue;
   }
   assert.deepEqual(result.warnings,[]);
   const sp=result.state.skillPoints,tx=sp.transactions.cost;
   assert.equal(tx.spent+tx.thrillSpent,spend);
   assert.equal(sp.thrill.x,thrill-offset);
   assert.equal(sp.balance,Math.min(cap,balance+offset-spend+gain));
   assert.equal(sp.balance+sp.thrill.x,balance+thrill-spend+tx.gained);
   assert.equal(initial.skillPoints.balance,balance);
   assert.equal(initial.skillPoints.thrill.x,thrill);
  }
 }
});

test('Shared SP ledger caps refunds, offsets Sparxie costs and consumes Loot credits only once',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const s=make('s','1506');s.control.godmode=true;s.resources.banger=1;s.bangerGrants=[{points:1,remainingTurns:2}];
 const initial={punchline:0,skillPoints:{balance:2,cap:5,thrill:{p:2},transactions:{}},units:[s,make('p','1501'),make('e','1505')]};
 const spend={kind:'skillPointChange',unitId:'p',eventId:'paid',spend:3,gain:0,useThrill:true};
 const paid=advanceTeamResources(initial,spend,{});
 assert.deepEqual(paid.warnings,[]);assert.equal(paid.state.skillPoints.balance,1);assert.equal(paid.state.skillPoints.thrill.p,0);
 assert.deepEqual(paid.state.skillPoints.transactions.paid,{unitId:'p',spent:1,thrillSpent:2,gained:0});
 assert.equal(initial.skillPoints.balance,2);
 const duplicate=advanceTeamResources(paid.state,spend,{});assert.ok(duplicate.warnings.length);assert.deepEqual(duplicate.state,paid.state);
 const unaffordable=advanceTeamResources(paid.state,{...spend,eventId:'bad',spend:2},{});
 assert.ok(unaffordable.warnings.length);assert.deepEqual(unaffordable.state,paid.state);
 const loot={kind:'loot',unitId:'s',spEventId:'paid',attemptId:'l1',params:[60,0,.45,.2,.2,3,2],enemyCount:1,skillPointCap:99,startingSkillPoints:99,startingChance:1,attempt:{roll:0,reward:'egg'}};
 const result=replayResourceEffects(initial,[{kind:'resource',event:spend},loot,{...loot,attemptId:'l2'},{...loot,attemptId:'l3'},{kind:'resource',event:{kind:'skillPointChange',unitId:'e',eventId:'basic',spend:0,gain:1}}],{});
 assert.equal(result.complete,true,result.warnings.join('; '));assert.equal(result.state.skillPoints.balance,5);assert.equal(result.lootStates.s.skillPoints,5);
 assert.deepEqual(result.lootRows.map(x=>x.row.skillPointsRecovered),[2,2,0]);
 const invalid=replayResourceEffects(initial,[{kind:'resource',event:spend},loot,loot,{...loot,attemptId:'l2'},{...loot,attemptId:'l3'},{...loot,attemptId:'l4'}],{});
 assert.equal(invalid.complete,false);assert.equal(invalid.lootRows.length,3);assert.equal(invalid.state.skillPoints.balance,5);
});

test('Ranked SP actions and Farming share atomic payment, reward and trigger provenance',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const initial={punchline:0,skillPoints:{balance:1,cap:5,thrill:{p:1},transactions:{}},units:[make('p','1501'),make('w','1513')]};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:DEFAULT_MECHANIC_SETTINGS});
 const ranked={profiles:{p:profile('p','1501','Fire',{'150101':1,'150109':1}),w:profile('w','1513','Quantum',{'151302':1})},skills:{'150101':{params:[[.5]]},'150109':{params:[[2,1,2,.1,.05]]},'151302':{params:[[1.2,4,4]]}}};
 const skill={kind:'rankedAction',unitId:'w',mechanicId:'waveflairSkill',enemyId:'boss',actionId:'skill'};
 const basic={kind:'rankedAction',unitId:'p',mechanicId:'sparxieBasic',enemyId:'boss',actionId:'basic'};
 const farming={kind:'sparxieFarming',unitId:'p',actionId:'gift',gift:'straightFire',cost:1};
 const args=[{w:{characterId:'1513',params:[10,.4,.72,30,20,1,1]}},[],undefined,undefined,ranked];
 const r=replayResourceEffects(initial,[skill,basic,farming],...args);
 assert.equal(r.complete,true,r.warnings.join('; '));assert.equal(r.state.skillPoints.balance,3);assert.equal(r.state.skillPoints.thrill.p,0);assert.equal(r.state.punchline,6);
 assert.equal(r.state.units[1].resources.fervor,4);
 const ult={...skill,mechanicId:'waveflairUltimate',actionId:'ult'};
 ranked.profiles.w.traceLevels['151303']=1;ranked.skills['151303']={params:[[4,8,6,.3,4]]};
 const crossing=replayResourceEffects(initial,[skill,ult],...args);
 assert.equal(crossing.state.punchline,10);assert.equal(crossing.state.units[1].resources.fervor,12);
 assert.equal(crossing.state.skillPoints.balance,0);assert.equal(crossing.pendingActions.length,1);
 assert.equal(crossing.pendingActions[0].action.fixedPunchline,20);
 assert.equal(crossing.replay.active[0].snapshot,30);assert.equal(crossing.replay.active[0].remaining,4);
 assert.equal(crossing.replay.hits.at(-1).effects.length,0);
 const end=unitId=>({kind:'resource',event:{kind:'turnEnded',unitId}});
 const turns=[ult,end('p'),end('w'),end('w'),end('w')];
 assert.equal(replayResourceEffects(initial,turns,...args).replay.active[0].remaining,1);
 assert.equal(replayResourceEffects(initial,[...turns,end('w')],...args).replay.active.length,0);
 const bad=replayResourceEffects(initial,[skill],{},[],undefined,undefined,ranked);
 assert.equal(bad.state.skillPoints.balance,1);assert.equal(bad.state.punchline,0);assert.equal(bad.timeline.length,0);
 assert.deepEqual(r.actionSpRecords.map(x=>[x.actionId,x.effectiveSpent,x.gained,x.attack]),[['skill',1,0,true],['basic',0,1,true],['gift',1,2,false]]);
 const blocked=replayResourceEffects(initial,[skill,{...skill,actionId:'skill2'}],...args);
 assert.equal(blocked.complete,false);assert.equal(blocked.timeline.filter(x=>x.kind==='hit').length,1);assert.equal(blocked.state.skillPoints.balance,0);
 const duplicate=replayResourceEffects(initial,[basic,basic],...args);assert.equal(duplicate.complete,false);assert.equal(duplicate.state.skillPoints.balance,2);
 const noFunds={...initial,skillPoints:{...initial.skillPoints,balance:0,thrill:{p:0}}};
 const rejected=replayResourceEffects(noFunds,[farming],...args);assert.equal(rejected.complete,false);assert.deepEqual(rejected.state,noFunds);assert.equal(rejected.actionSpRecords.length,0);
 const unreal=replayResourceEffects(initial,[{...farming,gift:'unrealBanger'}],...args);assert.equal(unreal.state.punchline,1);assert.equal(unreal.state.skillPoints.balance,1);
});

test('Shared Loot credit and probability survive replay continuation without duplicate refunds',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const s=make('s','1506');s.control.godmode=true;s.resources.banger=1;s.bangerGrants=[{points:1,remainingTurns:2}];
 const initial={punchline:0,skillPoints:{balance:3,cap:5,thrill:{p:1},transactions:{}},units:[s,make('p','1501')]};
 const spend={kind:'resource',event:{kind:'skillPointChange',unitId:'p',eventId:'paid',spend:3,gain:0,useThrill:true}};
 const loot={kind:'loot',unitId:'s',spEventId:'paid',attemptId:'first',params:[60,0,.45,.2,.2,3,2],enemyCount:1,skillPointCap:5,startingSkillPoints:3,startingChance:1,attempt:{roll:0,reward:'egg'}};
 const first=replayResourceEffects(initial,[spend,loot],{});
 assert.equal(first.complete,true,first.warnings.join('; '));assert.equal(first.state.skillPoints.balance,3);
 assert.equal(first.state.skillPoints.lootChance.s,.2);
 const next=replayResourceEffects(first.state,[{...loot,attemptId:'second',attempt:{roll:.5}},{...loot,attemptId:'third'}],{});
 assert.equal(next.complete,true,next.warnings.join('; '));assert.equal(next.state.skillPoints.balance,5);assert.equal(next.lootRows[0].row.triggered,false);assert.equal(next.state.skillPoints.lootChance.s,.04000000000000001);
 assert.equal(Object.keys(next.state.skillPoints.lootCredits).length,3);
 const dup=replayResourceEffects(next.state,[loot,{...loot,attemptId:'fourth'}],{});
 assert.equal(dup.complete,false);assert.equal(dup.lootRows.length,0);assert.deepEqual(dup.state,next.state);
 const malformed={...next.state,skillPoints:{...next.state.skillPoints,lootCredits:{...next.state.skillPoints.lootCredits,extra:{transactionId:'paid',unitId:'s'}}}};
 const invalid=advanceTeamResources(malformed,{kind:'skillPointChange',unitId:'p',eventId:'new',spend:0,gain:1},{});
 assert.ok(invalid.warnings.length);assert.deepEqual(invalid.state,malformed);
 const badReset=replayResourceEffects(first.state,[{...loot,attemptId:'reset',resetChance:true}],{});
 assert.equal(badReset.complete,false);assert.deepEqual(badReset.state,first.state);
 assert.equal(initial.skillPoints.balance,3);assert.equal(first.state.skillPoints.balance,3);
});

test('Ranked Silver Wolf Godmode entry and explicit Enhanced Basic completion preserve MMR until exit',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const initial={punchline:0,skillPoints:{balance:2,cap:5,thrill:{},transactions:{},lootChance:{s:.2}},units:[{id:'s',characterId:'1506',resources:{...EMPTY_RESOURCES,mmr:60},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const talent=[60,240,.2,.002,3,.004];
 const ranked={profiles:{s:{id:'s',name:'SW',characterId:'1506',path:'Elation',element:'Imaginary',level:80,stats:[],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels:{'150603':1,'150604':1,'150608':1},settings:DEFAULT_MECHANIC_SETTINGS}},skills:{'150603':{params:[[60,0,.45,.2,.2,3,2]]},'150604':{params:[talent]},'150608':{params:[[1.2,0,100,.5,3,60,2,.15]]}}};
 const enter={kind:'silverWolfUltimate',unitId:'s',actionId:'ult'};
 const basic=id=>({kind:'rankedAction',unitId:'s',mechanicId:'sw999EnhancedBasic',enemyId:'boss',actionId:id});
 const finish=id=>({kind:'silverWolfBasicComplete',unitId:'s',actionId:id});
 const run=(state,steps)=>replayResourceEffects(state,steps,{s:{characterId:'1506',params:talent}},[],undefined,undefined,ranked);
 ranked.profiles.s.majorTraceParams={'1506103':[20]};
 const traced=run(initial,[enter,enter]);assert.equal(traced.state.units[0].resources.mmr,80);
 ranked.profiles.s.traceLevels['150602']=1;ranked.skills['150602']={params:[[1.6,5]]};
 const skill={kind:'rankedAction',unitId:'s',mechanicId:'sw999Skill',actionId:'paid',enemyId:'boss'};
 const paid=run(initial,[skill,skill]);assert.equal(paid.state.skillPoints.balance,1);assert.equal(paid.state.punchline,5);assert.equal(paid.state.units[0].resources.mmr,65);
 ranked.profiles.s.majorTraceParams={};
 const first=run(initial,[enter,basic('b1')]);
 assert.equal(first.complete,false);assert.equal(first.state.units[0].control.godmode,true);assert.equal(first.state.units[0].resources.mmr,60);assert.equal(first.state.skillPoints.balance,2);assert.equal(first.state.skillPoints.lootChance.s,1);
 assert.equal(first.godmodeTransitions[0].actionAdvance,100);
 const free=id=>Array.from({length:3},(_,i)=>({kind:'loot',unitId:'s',freeBasicId:id,attemptId:id+'-loot-'+i,params:[],enemyCount:1,skillPointCap:5,startingSkillPoints:2,startingChance:1,attempt:{roll:.99,reward:'sword',totalDamage:0,highestHpEnemyId:'boss'}}));
 const premature=run(first.state,[finish('b1')]);assert.equal(premature.complete,false);assert.deepEqual(premature.state,first.state);
 const partial=run(first.state,[free('b1')[0]]);assert.equal(partial.state.units[0].silverWolfLifecycle.freeRemaining,2);assert.equal(partial.lootRows[0].row.triggered,true);assert.equal(partial.state.skillPoints.balance,2);
 const dup=run(partial.state,[free('b1')[0]]);assert.equal(dup.lootRows.length,0);assert.deepEqual(dup.state,partial.state);
 const next=run(partial.state,[...free('b1').slice(1),finish('b1'),basic('b2'),...free('b2'),finish('b2'),basic('b3'),...free('b3'),finish('b3')]);
 assert.equal(next.state.units[0].silverWolfLifecycle.freeAttemptIds.length,9);
 assert.equal(next.state.skillPoints.lootChance.s,1);
 assert.equal(next.complete,true,next.warnings.join('; '));assert.equal(next.state.units[0].control.godmode,false);assert.equal(next.state.units[0].resources.mmr,0);assert.equal(next.state.skillPoints.balance,2);
 assert.deepEqual(next.godmodeTransitions.map(x=>x.kind),['basicCompleted','basicCompleted','exited']);
 const repeat=run(first.state,[enter,basic('b1'),finish('wrong')]);assert.equal(repeat.complete,false);assert.deepEqual(repeat.state,first.state);
 const low={...initial,units:[{...initial.units[0],resources:{...initial.units[0].resources,mmr:59}}]};
 assert.equal(run(low,[enter]).state.units[0].control.godmode,false);
 assert.equal(initial.units[0].control.godmode,false);
 // Explicit checkpoint positions are synthetic, not claimed game timings.
 const staged=run(initial,[enter,{...basic('wave'),swProgress:{waveId:'w1',enemyIds:['boss'],lootAfter:[20,50,80]}}]);
 assert.equal(staged.timeline.filter(x=>x.kind==='hit').length,0);
 const bounce=(start,n,target='boss')=>({kind:'silverWolfBounce',unitId:'s',actionId:'wave',start,targets:Array(n).fill(target)});
 const interrupt={kind:'silverWolfWaveInterrupt',unitId:'s',actionId:'wave',waveId:'w1'};
 const resume={kind:'silverWolfWaveResume',unitId:'s',actionId:'wave',waveId:'w2',enemyIds:['new']};
 const early=run(staged.state,[free('wave')[0],bounce(0,21)]);assert.equal(early.complete,false);assert.deepEqual(early.state,staged.state);
 const part=run(staged.state,[bounce(0,20),free('wave')[0],bounce(20,10),interrupt]);
 assert.equal(part.timeline.filter(x=>x.kind==='hit').length,30);assert.equal(part.state.units[0].silverWolfLifecycle.progress.nextBounce,30);
 const bad=run(part.state,[bounce(30,20),finish('wave')]);assert.equal(bad.complete,false);assert.deepEqual(bad.state,part.state);
 const tail=run(part.state,[resume,bounce(30,20,'new'),free('wave')[1],bounce(50,30,'new'),free('wave')[2],bounce(80,20,'new'),{kind:'silverWolfFinalHit',unitId:'s',actionId:'wave'},finish('wave')]);
 assert.equal(tail.complete,true,tail.warnings.join('; '));assert.equal(tail.timeline.filter(x=>x.kind==='hit').length,71);assert.ok(tail.timeline.filter(x=>x.kind==='hit').every(x=>x.enemyId==='new'));
 assert.equal(tail.waveTransitions[0].extraTurnRequested,true);
 const explicit={queueMode:'explicit',profiles:{},buildAction:()=>[]};
 const waveRun=(state,steps)=>replayResourceEffects(state,steps,{s:{characterId:'1506',params:talent}},[],explicit,undefined,ranked);
 const queued=waveRun(part.state,[resume]);assert.equal(queued.pendingActions[0].action.mechanicId,'sw999WaveTurn');
 const denied=waveRun(queued.state,[bounce(30,20,'new')]);assert.equal(denied.replay.hits.length,0);
 const ack=waveRun(queued.state,[{kind:'dispatchSecondary',expectedId:queued.pendingActions[0].id},bounce(30,20,'new')]);assert.equal(ack.executed.length,1);assert.equal(ack.replay.hits.length,20);assert.equal(ack.state.units[0].silverWolfLifecycle.progress.nextBounce,50);assert.equal(tail.state.units[0].control.enhancedBasics,1);
 assert.equal(tail.state.units[0].resources.mmr,60);assert.equal(tail.state.skillPoints.balance,2);
 const duplicateWave=run(part.state,[{...resume,waveId:'w1'}]);assert.deepEqual(duplicateWave.state,part.state);
});

test('Ranked paid Loot damage derives Sword from each mitigated enemy hit and ignores manual total',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const s={id:'s',characterId:'1506',resources:{...EMPTY_RESOURCES,banger:20},control:{...EMPTY_CONTROL_STATE,godmode:true},bangerGrants:[{points:20,remainingTurns:2}]};
 const initial={punchline:0,skillPoints:{balance:2,cap:5,thrill:{},transactions:{}},units:[s]};
 const talent=[60,240,.2,.002,3,.004];
 const profile={id:'s',name:'SW',characterId:'1506',path:'Elation',element:'Imaginary',level:80,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:0}],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels:{'150603':1,'150604':1},settings:DEFAULT_MECHANIC_SETTINGS};
 const ranked={profiles:{s:profile},skills:{'150603':{params:[[60,0,.45,.2,.2,3,2]]},'150604':{params:[talent]}}};
 const spend={kind:'resource',event:{kind:'skillPointChange',unitId:'s',eventId:'paid',spend:2,gain:0}};
 const loot={kind:'loot',unitId:'s',spEventId:'paid',attemptId:'l1',params:[],enemyCount:2,skillPointCap:5,startingSkillPoints:2,startingChance:1,attempt:{roll:0,reward:'sword',totalDamage:999999,highestHpEnemyId:'boss'},damage:{enemyIds:['boss','add'],postHitHp:{boss:100,add:200}}};
 const run=(steps)=>replayResourceEffects(initial,steps,{s:{characterId:'1506',params:talent}},[],undefined,undefined,ranked);
 const result=run([spend,loot,{...loot,attemptId:'l2',attempt:{roll:0,reward:'egg'}}]);
 assert.equal(result.complete,true,result.warnings.join('; '));assert.equal(result.lootGroups.length,2);assert.equal(result.state.skillPoints.balance,2);assert.equal(result.lootRows[0].row.trueDamage,undefined);
 const enemy={...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false};
 const args={sequence:{title:'loot',events:[],notes:[]},stats:[],enemy,settings:DEFAULT_MECHANIC_SETTINGS,timeline:result.timeline,attackerProfiles:{s:profile},enemyProfiles:{boss:enemy,add:{...enemy,enemyRes:20}},lootGroups:result.lootGroups,resourceReplayComplete:result.complete};
 const out=evaluateMechanicSequence(args);
 const expected=7535.107*.225*2*(1+20*5/260)*.5*.9*1.8;
 assert.ok(Math.abs(out.lootTallies[0].damage-expected)<.02);assert.ok(Math.abs(out.lootTallies[0].swordDamage-expected*.2)<.02);
 assert.equal(out.lootTallies[0].targetId,'add');assert.deepEqual(out.rows.map(x=>x.lootId),['l1','l1','l1','l2','l2']);assert.equal(out.rows[2].kind,'true');assert.equal(out.rows[2].crit,null);
 assert.deepEqual(out.derivedDamageEvents,[{id:JSON.stringify(['loot','l1','add']),kind:'true',attackerId:'s',enemyId:'add',damage:out.rows[2].average,scope:'loot',mode:'expected'}]);
 const missing=evaluateMechanicSequence({...args,enemyProfiles:{boss:enemy}});assert.equal(missing.rows.filter(x=>x.kind==='true').length,0);
 const critProfile={...profile,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}]};
 const explicit=evaluateMechanicSequence({...args,attackerProfiles:{s:critProfile},lootCritOutcomes:{l1:[true,false],l2:[false,true]}});
 assert.equal(explicit.lootTallies[0].mode,'explicit');assert.equal(explicit.lootTallies[0].complete,true);
 assert.ok(Math.abs(explicit.lootTallies[0].damage-expected*2.8/1.8)<.02);assert.ok(Math.abs(explicit.lootTallies[0].swordDamage-expected*2.8/1.8*.2)<.02);
 assert.equal(explicit.rows[2].resolvedDamage,explicit.rows[2].average);
 const roundtrip=evaluateMechanicSequence({...args,timeline:JSON.parse(JSON.stringify(result.timeline)),lootGroups:JSON.parse(JSON.stringify(result.lootGroups))});
 assert.deepEqual(roundtrip.lootTallies,out.lootTallies);
 assert.ok(Math.abs(out.enemyTotals.boss-expected*2/1.8)<.03);
 assert.ok(Math.abs(out.enemyTotals.add-expected*1.6/1.8-expected*.2)<.04);
 const withRes=evaluateMechanicSequence({...args,enemyProfiles:{boss:{...enemy,resByElement:{Imaginary:20}},add:{...enemy,enemyRes:20}},enemyEffectsById:{add:[{kind:'vulnerability',value:25,source:'test',target:'enemy'}]}});
 assert.ok(Math.abs(withRes.lootTallies[0].damage-expected*(.8+.8*1.25)/1.8)<.02);
 const missingRes=evaluateMechanicSequence({...args,enemyProfiles:{boss:{...enemy,resByElement:{Quantum:0}},add:enemy}});assert.equal(missingRes.lootTallies[0].complete,false);
 const merrymake=evaluateMechanicSequence({...args,attackerProfiles:{s:{...profile,merrymakeBonus:25}}});assert.ok(Math.abs(merrymake.lootTallies[0].damage-expected*1.25)<.02);
 const wrongHp=evaluateMechanicSequence({...args,lootGroups:result.lootGroups.map(g=>g.id==='l1'?{...g,postHitHp:{boss:100,add:200,ghost:300}}:g)});assert.equal(wrongHp.lootTallies[0].complete,false);
 const impossible=evaluateMechanicSequence({...args,lootCritOutcomes:{l1:[true,false]}});assert.equal(impossible.lootTallies[0].complete,false);
 const short=evaluateMechanicSequence({...args,lootCritOutcomes:{l1:[false]}});assert.equal(short.lootTallies[0].complete,false);
 const unknown=evaluateMechanicSequence({...args,lootCritOutcomes:{ghost:[false]}});assert.ok(unknown.lootTallies.every(x=>!x.complete));
 const duplicated=evaluateMechanicSequence({...args,lootGroups:[...result.lootGroups,result.lootGroups[0]]});assert.ok(duplicated.lootTallies.every(x=>!x.complete));
 const tagged=result.timeline.find(x=>x.kind==='hit'&&x.lootId==='l1');
 const altered=evaluateMechanicSequence({...args,timeline:result.timeline.map(x=>x===tagged?{...x,packet:{...x.packet,coefficient:99}}:x)});assert.equal(altered.lootTallies[0].complete,false);
 const orphan=evaluateMechanicSequence({...args,timeline:[...result.timeline,{...tagged,lootId:'ghost'}]});assert.ok(orphan.lootTallies.every(x=>!x.complete));
 const invalid=run([spend,{...loot,damage:{enemyIds:['boss','add']}}]);assert.equal(invalid.lootGroups.length,0);assert.equal(invalid.state.skillPoints.balance,0);assert.equal(invalid.state.skillPoints.lootCredits,undefined);
 const failed=run([spend,loot,{...loot,attemptId:'miss',attempt:{roll:.9}}]);assert.equal(failed.lootGroups.length,1);
 const overflowState={...initial,units:[{...s,resources:{...s.resources,mmr:100}}]};
 const overflowReplay=replayResourceEffects(overflowState,[spend,loot],{s:{characterId:'1506',params:talent}},[],undefined,undefined,ranked);
 const overflowProfile={...profile,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:90},{stat:'CRIT DMG',value:100}]};
 const overflow=evaluateMechanicSequence({...args,timeline:overflowReplay.timeline,lootGroups:overflowReplay.lootGroups,attackerProfiles:{s:overflowProfile},lootCritOutcomes:{l1:[true,true]}});
 // 50 of 100 MMR points fill the missing 10% CR; remaining 50 grant 20% CD.
 assert.equal(overflow.lootTallies[0].complete,true);assert.ok(Math.abs(overflow.lootTallies[0].damage-expected*2.2)<.02);
 const nonCrit=evaluateMechanicSequence({...args,timeline:overflowReplay.timeline,lootGroups:overflowReplay.lootGroups,attackerProfiles:{s:overflowProfile},lootCritOutcomes:{l1:[false,true]}});assert.equal(nonCrit.lootTallies[0].complete,false);
 const overCap={...initial,units:[{...s,resources:{...s.resources,mmr:301}}]};
 const rejected=replayResourceEffects(overCap,[spend,loot],{s:{characterId:'1506',params:talent}},[],undefined,undefined,ranked);assert.equal(rejected.lootGroups.length,0);assert.equal(rejected.state.skillPoints.lootCredits,undefined);
});

test('Ranked free Loot and separate Aha Instant share stay isolated in one combat replay',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId)=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 const s=make('s','1506');s.control.godmode=true;s.resources.banger=20;s.bangerGrants=[{points:20,remainingTurns:2}];s.silverWolfLifecycle={usedIds:['basic'],pendingBasic:'basic',freeRemaining:1,chance:.2};
 const initial={punchline:40,skillPoints:{balance:0,cap:5,thrill:{},transactions:{},lootChance:{s:.2}},units:[s,make('a','1511'),make('y','1502')]};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:0}],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:DEFAULT_MECHANIC_SETTINGS});
 const ranked={profiles:{s:profile('s','1506','Imaginary',{'150603':1,'150604':1}),a:profile('a','1511','Quantum',{'151120':1}),y:profile('y','1502','Physical',{'150220':1})},skills:{'150603':{params:[[60,0,.45,.2,.2,3,2]]},'150604':{params:[[60,240,.2,.002,3,.004]]},'151120':{params:[[.3,.2]]},'150220':{params:[[1,.5,.16,3,5,.1]]}}};
 const loot={kind:'loot',unitId:'s',freeBasicId:'basic',attemptId:'free',params:[],enemyCount:1,skillPointCap:5,startingSkillPoints:0,startingChance:.2,attempt:{roll:.99,reward:'sword'},damage:{enemyIds:['boss'],postHitHp:{boss:50000}}};
 const instant={kind:'ahaInstant',instantId:'instant',ahaUnitId:'a',participants:['y'],consumed:40,enemyId:'boss',enemyCount:1,enemyIds:['boss']};
 const result=replayResourceEffects(initial,[loot,{kind:'silverWolfBasicComplete',unitId:'s',actionId:'basic'},instant],{s:{characterId:'1506',params:[60,240,.2,.002,3,.004]},a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}},[],undefined,undefined,ranked);
 assert.equal(result.complete,true,result.warnings.join('; '));assert.equal(result.state.skillPoints.balance,0);assert.equal(result.state.skillPoints.lootChance.s,.2);assert.equal(result.state.skillPoints.lootCredits,undefined);
 const enemy={...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false};
 const args={sequence:{title:'combined',events:[],notes:[]},stats:[],enemy,settings:DEFAULT_MECHANIC_SETTINGS,timeline:result.timeline,attackerProfiles:ranked.profiles,enemyProfiles:{boss:enemy},lootGroups:result.lootGroups,instantGroups:result.instantGroups,resourceReplayComplete:result.complete};
 const out=evaluateMechanicSequence(args);
 assert.equal(out.lootTallies[0].complete,true);assert.equal(out.instantTallies[0].complete,true);
 const lootExpected=7535.107*.45*2*(1+20*5/260)*.5*.9;
 const instantExpected=7535.107*2*(1+40*5/280)*.5*.9*1.16;
 assert.ok(Math.abs(out.lootTallies[0].damage-lootExpected)<.02);assert.ok(Math.abs(out.instantTallies[0].eligibleDamage-instantExpected)<.02);
 assert.deepEqual(out.rows.filter(x=>x.kind==='true').map(x=>[x.lootId,x.instantId]),[['free',undefined],[undefined,'instant']]);
 const alone=evaluateMechanicSequence({...args,timeline:result.timeline.filter(x=>x.kind!=='hit'||!x.lootId),lootGroups:[]});
 assert.equal(alone.instantTallies[0].eligibleDamage,out.instantTallies[0].eligibleDamage);
});

test('Explicit ranked attack completion queues Great Boon, Pearl and expenditure-linked Loot once',async()=>{
 const resources=url('elationResources');
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')})}));
 const make=(id,characterId,banger=0)=>({id,characterId,resources:{...EMPTY_RESOURCES,banger},control:{...EMPTY_CONTROL_STATE},bangerGrants:banger?[{points:banger,remainingTurns:2}]:[]});
 const s=make('s','1506',20);s.control.godmode=true;
 const initial={punchline:10,skillPoints:{balance:2,cap:5,thrill:{},transactions:{}},units:[s,make('y','1502',15),make('p','1503'),make('w','1513')],secondaryQueue:{nextOrdinal:0,pending:[],executedIds:[],pearlCharges:[{sourceId:'p',recipientId:'w',coefficient:10,level:1}]}};
 const profile=(id,characterId,element,traceLevels)=>({id,name:id,characterId,path:'Elation',element,level:80,stats:[{stat:'Elation',value:100}],baseStats:[],majorTraceParams:{},damageEffects:[],traceLevels,settings:DEFAULT_MECHANIC_SETTINGS});
 const ranked={profiles:{s:profile('s','1506','Imaginary',{'150603':1,'150604':1}),y:profile('y','1502','Physical',{'150204':1}),w:profile('w','1513','Quantum',{'151302':1})},skills:{'150603':{params:[[60,0,.45,.2,.2,3,2]]},'150604':{params:[[60,240,.2,.002,3,.004]]},'150204':{params:[[.1]]},'151302':{params:[[1.2,4,4]]}}};
 const options={queueMode:'explicit',profiles:{},buildAction:()=>[]};
 const run=(state,steps)=>replayResourceEffects(state,steps,{s:{characterId:'1506',params:[60,240,.2,.002,3,.004]},w:{characterId:'1513',params:[10,.4,.72,30,20,1,1]}},[],options,undefined,ranked);
 const start=run(initial,[{kind:'rankedAction',unitId:'w',mechanicId:'waveflairSkill',enemyId:'boss',actionId:'skill'}]);
 assert.equal(start.state.skillPoints.balance,1);assert.equal(start.pendingActions.length,1);assert.equal(start.pendingActions[0].action.mechanicId,'sw999PaidLoot');
 const done=run(start.state,[{kind:'attackCompleted',actionId:'skill'}]);
 assert.deepEqual(done.pendingActions.map(e=>e.action.mechanicId),['sw999PaidLoot','pearlNextAttack','yaoGreatBoon','yaoGreatBoon']);
 assert.equal(done.state.secondaryQueue.pearlCharges.length,0);
 // Only the Yao-targeted Elation bonus contributes to the queued floor.
 const buff=(id,target,stat,value)=>({kind:'activate',definition:{id,label:id,source:{kind:'manual',id},trigger:'status_applied',recipient:'allies',channel:{kind:'stat',stat},formula:{kind:'constant',value},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:1,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0},input:{sourceUnitId:'p',targetUnitId:target,targetSide:'ally',event:'status_applied'}});
 const buffs=[buff('floor','y','Elation',50),buff('other','p','Elation',200),buff('crit','y','CRIT DMG',300)];
 const completeAttack={kind:'attackCompleted',actionId:'skill'};
 const boosted=run(start.state,[...buffs,completeAttack]);
 const floors=r=>r.pendingActions.filter(a=>a.action.mechanicId==='yaoGreatBoon').map(a=>a.action.packet.minimumElation);
 assert.deepEqual(floors(boosted),[150,150]);
 assert.deepEqual(floors(run(start.state,[...buffs,{kind:'deactivate',sourceUnitId:'p',effectId:'floor'},completeAttack])),[100,100]);
 assert.deepEqual(floors(run(start.state,[completeAttack,...buffs])),[100,100]);
 assert.deepEqual(floors(done),[100,100]);
 const duplicate=run(done.state,[{kind:'attackCompleted',actionId:'skill'}]);assert.equal(duplicate.pendingActions.length,4);
 const loot={kind:'loot',unitId:'s',spEventId:'skill',secondaryId:done.pendingActions[0].id,attemptId:'loot',params:[],enemyCount:1,skillPointCap:5,startingSkillPoints:1,startingChance:1,attempt:{roll:0,reward:'egg'},damage:{enemyIds:['boss']}};
 const resolved=run(done.state,[loot,{kind:'dispatchSecondary'},{kind:'dispatchSecondary'},{kind:'dispatchSecondary'}]);
 assert.equal(resolved.complete,true,resolved.warnings.join('; '));assert.equal(resolved.state.skillPoints.balance,3);assert.equal(resolved.lootGroups.length,1);assert.equal(resolved.replay.hits.length,4);
 assert.deepEqual(resolved.replay.hits.slice(1).map(h=>h.packet.pointsOverride),[14,15,15]);assert.equal(resolved.state.secondaryQueue.executedIds.length,4);
 const retry=run(resolved.state,[loot]);assert.equal(retry.lootGroups.length,0);assert.equal(retry.state.skillPoints.balance,3);
 const raw={kind:'resource',originId:'origin-1',event:{kind:'skillPointChange',unitId:'w',eventId:'raw',spend:1,gain:0}};
 const rawResult=run(resolved.state,[raw]);assert.equal(rawResult.pendingActions.length,1,rawResult.warnings.join('; '));assert.equal(rawResult.state.skillPoints.balance,2);
 const dupOrigin=run(rawResult.state,[{...raw,event:{...raw.event,eventId:'different'}}]);assert.equal(dupOrigin.state.skillPoints.balance,2);assert.equal(dupOrigin.pendingActions.length,1);
 const expiredState={...rawResult.state,units:rawResult.state.units.map(u=>u.id==='s'?{...u,control:{...u.control,godmode:false}}:u)};
 const expired=run(expiredState,[{kind:'expirePaidLoot',expectedId:rawResult.pendingActions[0].id}]);assert.equal(expired.complete,true,expired.warnings.join('; '));assert.equal(expired.state.skillPoints.balance,2);

 // Expiration must retire the original credit even across serialized continuations.
 assert.deepEqual(expired.state.skillPoints.transactions.raw.paidLoot,{ownerId:'s',expired:1});
 const restored=structuredClone(expired.state);
 restored.secondaryQueue.pending.push({...rawResult.pendingActions[0],ordinal:5,id:'secondary:5'});
 restored.secondaryQueue.nextOrdinal=6;
 const reused=run(restored,[{kind:'expirePaidLoot',expectedId:'secondary:5'}]);
 assert.equal(reused.complete,false);
 assert.deepEqual(reused.state,restored);
 assert.equal(reused.executed.length,0);
 const dropped=structuredClone(rawResult.state);
 dropped.secondaryQueue.pending=[];
 dropped.secondaryQueue.executedIds.push('secondary:4');
 assert.equal(run(dropped,[]).complete,false);
 const forged=structuredClone(rawResult.state);
 forged.secondaryQueue.pending[0].action.triggerId='wrong';
 assert.equal(run(forged,[]).complete,false);
 const mixed=structuredClone(initial);
 mixed.units[2]=make('x','1501');
 mixed.secondaryQueue.pearlCharges=[];
 mixed.skillPoints.thrill={x:2};
 const payment={...raw,event:{...raw.event,unitId:'x',spend:3,useThrill:true}};
 const reserved=run(mixed,[payment]);
 assert.equal(reserved.state.skillPoints.balance,1);
 assert.equal(reserved.state.skillPoints.thrill.x,0);
 assert.equal(reserved.pendingActions.length,3);
 const firstRoll={...loot,attemptId:'roll',spEventId:'raw',secondaryId:'secondary:0'};
 const stripped={...reserved.state,secondaryQueue:undefined};
 const bypass=replayResourceEffects(stripped,[firstRoll],{},[],undefined,undefined,ranked);
 assert.equal(bypass.complete,false);
 assert.deepEqual(bypass.state,stripped);
 assert.equal(bypass.lootRows.length,0);
 const partial=run(reserved.state,[firstRoll]);
 assert.equal(partial.state.skillPoints.balance,3);
 assert.equal(partial.pendingActions.length,2);
 const continuation=JSON.parse(JSON.stringify(partial.state));
 continuation.units[0].control.godmode=false;
 const expireSteps=[1,2].map(n=>({kind:'expirePaidLoot',expectedId:'secondary:'+n}));
 const closed=run(continuation,expireSteps);
 assert.equal(closed.complete,true,closed.warnings.join('; '));
 assert.equal(closed.state.skillPoints.transactions.raw.paidLoot.expired,2);
 assert.equal(Object.keys(closed.state.skillPoints.lootCredits).length,1);
 assert.equal(closed.state.skillPoints.balance,3);
 assert.equal(run(closed.state,[]).complete,true);
 assert.equal(reserved.state.skillPoints.transactions.raw.paidLoot.expired,0);
 const invalidFree=structuredClone(closed.state);
 invalidFree.units[0].silverWolfLifecycle={usedIds:[],chance:1,freeAttemptIds:['roll']};
 const collision=run(invalidFree,[{...raw,originId:'unique',event:{...raw.event,eventId:'unique'}}]);
 assert.equal(collision.complete,false);
 assert.match(collision.warnings.join(' '),/free Loot receipt/);
 assert.deepEqual(collision.state,invalidFree);
 const longHistory={...resolved.state,secondaryQueue:{...resolved.state.secondaryQueue,nextOrdinal:12,executedIds:Array.from({length:12},(_,i)=>'secondary:'+i)}};
 const continued=run(longHistory,[raw]);assert.equal(continued.pendingActions.length,1,continued.warnings.join('; '));assert.equal(continued.pendingActions[0].id,'secondary:12');
 const malformed={...resolved.state,secondaryQueue:{...resolved.state.secondaryQueue,nextOrdinal:99}};
 const denied=run(malformed,[raw]);assert.equal(denied.complete,false);assert.deepEqual(denied.state,malformed);assert.equal(denied.timeline.length,0);
 const budgetRun=replayResourceEffects(done.state,[loot,{kind:'dispatchSecondary'}],{s:{characterId:'1506',params:[60,240,.2,.002,3,.004]}},[],{...options,maxActions:1},undefined,ranked);assert.equal(budgetRun.executed.length,1);assert.equal(budgetRun.pendingActions.length,3);assert.equal(budgetRun.complete,false);
});

test('Unified owned combat links roster ranks, shared replay, effects and damage without fallback profiles',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const replayUrl=url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder});
 const simulator=url('mechanicSimulator',{combatAdapter:adapter,damagePreview:direct,specialDamage:special,elationDamage:elation});
 const {evaluateOwnedCombat,executeOwnedActionBoundaries}=await import(url('ownedCombat',{resourceReplay:replayUrl,resourceActionBuilder:builder,elationResources:resources,mechanicSimulator:simulator,mechanicSequences:url('mechanicSequences'),enemyHealth:url('enemyHealth')}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const unit={id:'y',characterId:'1502',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]};
 const initial={punchline:0,skillPoints:{balance:1,cap:5,thrill:{},transactions:{}},units:[unit]};
 const profile={id:'y',name:'Yao',characterId:'1502',path:'Elation',element:'Physical',level:80,stats:[{stat:'ATK',value:2000},{stat:'HP',value:3000},{stat:'DEF',value:1000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:50},{stat:'Elation',value:100}],baseStats:[],traceLevels:{'150201':1,'150202':1,'150204':1},majorTraceParams:{},damageEffects:[],settings:DEFAULT_MECHANIC_SETTINGS};
 const input={initial,profiles:{y:profile},catalogue:{characters:{'1502':{id:'1502',name:'Yao',path:'Elation',element:'Physical'}},character_skills:{'150201':{params:[[.5]]},'150202':{params:[[3,.1,3]]},'150204':{params:[[.1]]}}},enemies:{boss:DEFAULT_DAMAGE_SCENARIO},steps:[{kind:'rankedAction',unitId:'y',mechanicId:'yaoBasic',enemyId:'boss',actionId:'basic'},{kind:'attackCompleted',actionId:'basic'}]};
 const result=evaluateOwnedCombat(input);
 assert.equal(result.status,'complete',result.warnings.join('; '));assert.equal(result.state.skillPoints.balance,2);assert.equal(result.damage.rows.length,1);assert.equal(result.damage.enemyTotals.boss,450);assert.equal(initial.skillPoints.balance,1);
 assert.equal(result.state.punchline,3);
 const missingSkill=evaluateOwnedCombat({...input,profiles:{y:{...profile,traceLevels:{'150201':1,'150204':1}}}});
 assert.equal(missingSkill.status,'incomplete');assert.equal(missingSkill.state.punchline,0);assert.equal(missingSkill.state.skillPoints.balance,1);
 const ledger={enemies:{boss:{maxHp:600,initialHp:600,hp:600}},batchIds:[],receipts:[]};
 const first=evaluateOwnedCombat({...input,health:{ledger,batchId:'b1'}});
 assert.equal(first.status,'complete',first.warnings.join('; '));assert.equal(first.health.enemies.boss.hp,150);assert.equal(first.damageReceipts[0].hpRemoved,450);assert.equal(ledger.enemies.boss.hp,600);
 const secondInput={...input,initial:first.state,steps:[{...input.steps[0],actionId:'basic2'},{...input.steps[1],actionId:'basic2'}],health:{ledger:first.health,batchId:'b2'}};
 const second=evaluateOwnedCombat(secondInput);assert.equal(second.status,'complete',second.warnings.join('; '));assert.equal(second.health.enemies.boss.hp,0);assert.equal(second.damageReceipts[0].overkill,300);assert.equal(second.damageReceipts[0].defeated,true);assert.equal(second.damageReceipts[0].hpRemoved,150);
 const duplicate=evaluateOwnedCombat({...secondInput,health:{ledger:second.health,batchId:'b2'}});assert.equal(duplicate.status,'invalid');
 const dead=evaluateOwnedCombat({...secondInput,initial:second.state,steps:[{...input.steps[0],actionId:'basic3'},{...input.steps[1],actionId:'basic3'}],health:{ledger:second.health,batchId:'b3'}});assert.equal(dead.status,'incomplete');assert.deepEqual(dead.state,second.state);assert.deepEqual(dead.health,second.health);
 const corrupt=evaluateOwnedCombat({...secondInput,health:{ledger:{...first.health,enemies:{boss:{...first.health.enemies.boss,hp:149}}},batchId:'b2'}});assert.equal(corrupt.status,'invalid');
 const boundaries=[{id:'action-1',steps:input.steps},{id:'action-2',steps:secondInput.steps}];
 const chained=executeOwnedActionBoundaries({...input,profileBasis:'static',ledger,boundaries});
 assert.equal(chained.status,'complete',chained.warnings.join('; '));assert.equal(chained.health.enemies.boss.hp,0);assert.equal(chained.state.skillPoints.balance,3);
 const failedChain=executeOwnedActionBoundaries({...input,profileBasis:'static',ledger,boundaries:[...boundaries,{id:'action-3',steps:[{...input.steps[0],actionId:'basic3'},{...input.steps[1],actionId:'basic3'}]}]});
 assert.equal(failedChain.status,'incomplete');assert.deepEqual(failedChain.state,initial);assert.deepEqual(failedChain.health,ledger);
 const effect={id:'test-atk',label:'Test ATK',source:{kind:'character',id:'1502'},trigger:'status_applied',recipient:'self',channel:{kind:'stat',stat:'ATK'},formula:{kind:'constant',value:1000},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'scenario'},sampling:'snapshot',order:0};
 const activation={kind:'activate',definition:effect,input:{sourceUnitId:'y',targetUnitId:'y',targetSide:'ally',event:'status_applied'}};
 const buffed=executeOwnedActionBoundaries({...input,profileBasis:'static',ledger:{...ledger,enemies:{boss:{maxHp:2000,initialHp:2000,hp:2000}}},boundaries:[{id:'buff',steps:[activation]},{id:'attack',steps:input.steps}]});
 assert.equal(buffed.status,'complete',buffed.warnings.join('; '));assert.equal(buffed.results[1].damage.enemyTotals.boss,675);assert.equal(buffed.activeEffects.length,1);
 const timed={...activation,definition:{...effect,lifetime:{kind:'turns',count:1,clock:'recipient',boundary:'turn_end'}}};
 const turnStart={kind:'combatTurn',unitId:'y',turnId:'turn-1',boundary:'start'};
 const turnEnd={...turnStart,boundary:'end'};
 const withBanger={...initial,units:[{...unit,resources:{...unit.resources,banger:10},bangerGrants:[{points:10,remainingTurns:1}]}]};
 const turnLedger={...ledger,enemies:{boss:{maxHp:5000,initialHp:5000,hp:5000}}};
 const turns=executeOwnedActionBoundaries({...input,initial:withBanger,profileBasis:'static',ledger:turnLedger,boundaries:[{id:'start',steps:[turnStart,timed]},{id:'end',steps:[turnEnd]}]});
 assert.equal(turns.status,'complete',turns.warnings.join('; '));assert.equal(turns.state.units[0].resources.banger,0);assert.equal(turns.activeEffects.length,0);assert.equal(turns.state.secondaryQueue.turnHistory[0].closed,true);
 const repeat=evaluateOwnedCombat({...input,initial:turns.state,steps:[turnEnd]});assert.equal(repeat.status,'incomplete');assert.deepEqual(repeat.state,turns.state);
 const open=evaluateOwnedCombat({...input,initial:withBanger,steps:[turnStart,timed]});assert.equal(open.status,'complete',open.warnings.join('; '));assert.equal(open.activeEffects[0].remaining,1);
 const bypass=evaluateOwnedCombat({...input,initial:open.state,steps:[{kind:'resource',originId:'raw-end',event:{kind:'turnEnded',unitId:'y'}}]});assert.equal(bypass.status,'incomplete');assert.deepEqual(bypass.state,open.state);
 const wrongEnd=evaluateOwnedCombat({...input,initial:open.state,steps:[{...turnEnd,turnId:'wrong'}]});assert.equal(wrongEnd.status,'incomplete');
 const pending=evaluateOwnedCombat({...input,steps:input.steps.slice(0,1)});assert.equal(pending.status,'incomplete');assert.deepEqual(pending.state,initial);assert.equal(pending.replay.state.skillPoints.balance,2);
 const wrong=evaluateOwnedCombat({...input,profiles:{y:{...profile,characterId:'1505'}}});assert.equal(wrong.status,'invalid');assert.equal(wrong.replay,undefined);
 const missing=evaluateOwnedCombat({...input,steps:[{...input.steps[0],enemyId:'unknown'},input.steps[1]]});assert.equal(missing.status,'incomplete');assert.deepEqual(missing.state,initial);
 const rank=evaluateOwnedCombat({...input,profiles:{y:{...profile,traceLevels:{'150201':1}}}});assert.equal(rank.status,'invalid');
 const manual=evaluateOwnedCombat({...input,steps:[{kind:'hit',packet:{},attackerId:'y',enemyId:'boss'}]});assert.equal(manual.status,'invalid');
});

test('Enemy HP applies derived True DMG once and rejects stale Sword snapshots atomically',async()=>{
 const {applyEvaluatedDamage}=await import(url('enemyHealth'));
 const ledger={enemies:{boss:{maxHp:1000,initialHp:1000,hp:1000},add:{maxHp:900,initialHp:900,hp:900}},batchIds:[],receipts:[]};
 const row=(enemyId,average,kind='elation')=>({label:'Loot',kind,count:1,average,nonCrit:average,crit:null,element:'Imaginary',isFollowUp:false,target:'inspected',attackerId:'s',enemyId,lootId:'l1'});
 const derivedId=JSON.stringify(['loot','l1','add']);
 const damage={rows:[row('boss',300),row('add',100),row('add',80,'true')],diagnostics:[],derivedDamageEvents:[{id:derivedId,kind:'true',attackerId:'s',enemyId:'add',damage:80,scope:'loot',mode:'expected'}]};
 const groups=[{id:'l1',postHitHp:{boss:700,add:800}}];
 const result=applyEvaluatedDamage({ledger,batchId:'b1',damage,lootGroups:groups});
 assert.equal(result.complete,true,result.warnings.join('; '));assert.equal(result.ledger.enemies.add.hp,720);assert.equal(result.receipts.length,3);assert.equal(result.receipts[2].derivedId,derivedId);
 const stale=applyEvaluatedDamage({ledger,batchId:'b1',damage,lootGroups:[{id:'l1',postHitHp:{boss:700,add:801}}]});assert.equal(stale.complete,false);assert.deepEqual(stale.ledger,ledger);
 const duplicate=applyEvaluatedDamage({ledger:result.ledger,batchId:'b2',damage,lootGroups:[{id:'l1',postHitHp:{boss:400,add:620}}]});assert.equal(duplicate.complete,false);assert.deepEqual(duplicate.ledger,result.ledger);
});

test('Owned combat derives Sword target from chronological projected HP without caller snapshot',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const replayUrl=url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder});
 const simulator=url('mechanicSimulator',{combatAdapter:adapter,damagePreview:direct,specialDamage:special,elationDamage:elation});
 const {evaluateOwnedCombat}=await import(url('ownedCombat',{resourceReplay:replayUrl,resourceActionBuilder:builder,elationResources:resources,mechanicSimulator:simulator,mechanicSequences:url('mechanicSequences'),enemyHealth:url('enemyHealth')}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const unit={id:'s',characterId:'1506',resources:{...EMPTY_RESOURCES,banger:20},control:{...EMPTY_CONTROL_STATE,godmode:true},bangerGrants:[{points:20,remainingTurns:2}]};
 const initial={punchline:0,skillPoints:{balance:2,cap:5,thrill:{},transactions:{}},units:[unit]};
 const p={id:'s',name:'SW',characterId:'1506',path:'Elation',element:'Imaginary',level:80,stats:[{stat:'ATK',value:2000},{stat:'HP',value:3000},{stat:'DEF',value:1000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:50},{stat:'Elation',value:100}],baseStats:[],traceLevels:{'150603':1,'150604':1},majorTraceParams:{},damageEffects:[],settings:DEFAULT_MECHANIC_SETTINGS};
 const ledger={enemies:{boss:{maxHp:20000,initialHp:20000,hp:20000},add:{maxHp:21000,initialHp:21000,hp:21000}},batchIds:[],receipts:[]};
 const spend={kind:'resource',originId:'spend',event:{kind:'skillPointChange',unitId:'s',eventId:'sp',spend:1,gain:0}};
 const loot={kind:'loot',unitId:'s',spEventId:'sp',secondaryId:'secondary:0',attemptId:'sword',params:[],enemyCount:2,skillPointCap:5,startingSkillPoints:1,startingChance:1,attempt:{roll:0,reward:'sword'},damage:{enemyIds:['boss','add']}};
 const input={initial,profiles:{s:p},catalogue:{characters:{'1506':{id:'1506',path:'Elation',element:'Imaginary'}},character_skills:{'150603':{params:[[60,0,.45,.2,.2,3,2]]},'150604':{params:[[60,240,.2,.002,3,.004]]}}},enemies:{boss:DEFAULT_DAMAGE_SCENARIO,add:{...DEFAULT_DAMAGE_SCENARIO,enemyRes:20}},steps:[spend,loot],health:{ledger,batchId:'auto-sword'}};
 const result=evaluateOwnedCombat(input);assert.equal(result.status,'complete',result.warnings.join('; '));assert.equal(result.damage.lootTallies[0].targetId,'add');assert.equal(result.damageReceipts.length,3);
 assert.equal(result.replay.lootGroups[0].postHitHp.add,result.damageReceipts[1].hpAfter);assert.equal(result.damageReceipts[2].hpBefore,result.damageReceipts[1].hpAfter);
 const {executeOwnedActionBoundaries}=await import(url('ownedCombat',{resourceReplay:replayUrl,resourceActionBuilder:builder,elationResources:resources,mechanicSimulator:simulator,mechanicSequences:url('mechanicSequences'),enemyHealth:url('enemyHealth')}));
 const secondSpend={...spend,originId:'spend2',event:{...spend.event,eventId:'sp2'}};
 const secondLoot={...loot,spEventId:'sp2',secondaryId:'secondary:1',attemptId:'second',attempt:{roll:0,reward:'egg'}};
 const chain={...input,profileBasis:'static',ledger,boundaries:[{id:'one',steps:[spend,loot]},{id:'two',steps:[secondSpend,secondLoot]}]};
 const enough=executeOwnedActionBoundaries({...chain,maxActions:2});
 assert.equal(enough.status,'complete',enough.warnings.join('; '));
 assert.equal(enough.state.skillPoints.balance,2);
 assert.equal(enough.health.receipts.length,5);
 const ordinary={kind:'resource',originId:'gain',event:{kind:'skillPointChange',unitId:'s',eventId:'gain',spend:0,gain:1}};
 const afterBudget=executeOwnedActionBoundaries({...chain,maxActions:1,boundaries:[chain.boundaries[0],{id:'ordinary',steps:[ordinary]}]});
 assert.equal(afterBudget.status,'complete',afterBudget.warnings.join('; '));
 assert.equal(afterBudget.state.skillPoints.balance,2);
 const limited=executeOwnedActionBoundaries({...chain,maxActions:1});
 assert.equal(limited.status,'incomplete');
 assert.equal(limited.results[1].replay.executed.length,0);
 assert.deepEqual(limited.state,initial);
 assert.deepEqual(limited.health,ledger);
 assert.deepEqual(limited.activeEffects,[]);
 const stale=evaluateOwnedCombat({...input,steps:[spend,{...loot,damage:{...loot.damage,postHitHp:{boss:1,add:2}}}]});assert.equal(stale.status,'incomplete');assert.deepEqual(stale.state,initial);assert.deepEqual(stale.health,ledger);
});

test('Universal natural Instant executes owned Elation roster without playable Aha or finishing share',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const replayUrl=url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder});
 const simulator=url('mechanicSimulator',{combatAdapter:adapter,damagePreview:direct,specialDamage:special,elationDamage:elation});
 const {evaluateOwnedCombat}=await import(url('ownedCombat',{resourceReplay:replayUrl,resourceActionBuilder:builder,elationResources:resources,mechanicSimulator:simulator,mechanicSequences:url('mechanicSequences'),enemyHealth:url('enemyHealth')}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const unit={id:'y',characterId:'1502',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]};
 const initial={punchline:40,skillPoints:{balance:2,cap:5,thrill:{},transactions:{}},units:[unit]};
 const p={id:'y',name:'Yao',characterId:'1502',path:'Elation',element:'Physical',level:80,stats:[{stat:'ATK',value:2000},{stat:'HP',value:3000},{stat:'DEF',value:1000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:50},{stat:'Elation',value:100}],baseStats:[],traceLevels:{'150204':1,'150220':1},majorTraceParams:{},damageEffects:[],settings:DEFAULT_MECHANIC_SETTINGS};
 const step={kind:'ahaInstant',instantId:'natural',participants:['y'],consumed:40,enemyId:'boss',enemyCount:1};
 const input={initial,profiles:{y:p},catalogue:{characters:{'1502':{id:'1502',path:'Elation',element:'Physical'}},character_skills:{'150204':{params:[[.1]]},'150220':{params:[[1,.5,.16,3,5,.1]]}}},enemies:{boss:DEFAULT_DAMAGE_SCENARIO},steps:[step]};
 const result=evaluateOwnedCombat(input);assert.equal(result.status,'complete',result.warnings.join('; '));assert.equal(result.state.punchline,0);assert.equal(result.state.units.length,1);assert.equal(result.damage.rows.length,6);assert.ok(result.damage.rows.every(r=>r.attackerId==='y'));assert.equal(result.damage.derivedDamageEvents.length,0);assert.equal(result.damage.instantTallies[0].complete,true);
 const duplicate=evaluateOwnedCombat({...input,initial:{...result.state,punchline:40}});assert.equal(duplicate.status,'incomplete');assert.equal(duplicate.state.punchline,40);
 const partial=evaluateOwnedCombat({...input,steps:[{...step,consumed:20}]});assert.equal(partial.status,'incomplete');assert.equal(partial.state.punchline,40);
 assert.equal(result.state.skillPoints.balance,2);
 const unlocked={y:{...p,majorTraceParams:{'1502102':[1,.25,.4,.6],'1502103':[20,1]}}};
 for(const balance of [2,5]){
  const refund=evaluateOwnedCombat({...input,profiles:unlocked,initial:{...initial,skillPoints:{...initial.skillPoints,balance}}});
  assert.equal(refund.status,'complete',refund.warnings.join('; '));assert.equal(refund.state.skillPoints.balance,Math.min(5,balance+1));
 }
 for(const [profiles,duration,expected] of [[input.profiles,2,2],[unlocked,2,3],[unlocked,null,null]]){
  const grant=evaluateOwnedCombat({...input,profiles,steps:[{kind:'resource',originId:'grant',event:{kind:'bangerGrant',unitId:'y',amount:20,duration}}]});
  assert.equal(grant.state.units[0].bangerGrants[0].remainingTurns,expected);
 }
 const fake=evaluateOwnedCombat({...input,steps:[{...step,ahaUnitId:'fake'}]});assert.equal(fake.status,'incomplete');
});

test('Wave buff extension changes only finite allied recipient lifetimes',async()=>{
 const {replayActionEffects}=await import(adapter);
 const def={id:'extension',label:'Timed buff',source:{kind:'character',id:'1506'},trigger:'status_applied',recipient:'self',channel:{kind:'stat',stat:'ATK'},formula:{kind:'constant',value:100},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:1,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
 const activate={kind:'activate',definition:def,input:{sourceUnitId:'s',targetUnitId:'s',targetSide:'ally',event:'status_applied'}};
 const initial=replayActionEffects([activate]).active;
 const out=replayActionEffects([{kind:'extendRecipientBuffs',unitId:'s'},{kind:'turn',event:'turn_end',unitId:'s'}],initial);
 assert.equal(out.active[0].remaining,1);assert.equal(initial[0].remaining,1);
 const other=replayActionEffects([{kind:'extendRecipientBuffs',unitId:'other'},{kind:'turn',event:'turn_end',unitId:'s'}],initial);assert.equal(other.active.length,0);
});

test('Owned four-unit turn carries ranked Instant, shared SP, HP and receipts atomically',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const replayUrl=url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder});
 const simulator=url('mechanicSimulator',{combatAdapter:adapter,damagePreview:direct,specialDamage:special,elationDamage:elation});
 const {evaluateOwnedCombat,executeOwnedActionBoundaries}=await import(url('ownedCombat',{resourceReplay:replayUrl,resourceActionBuilder:builder,elationResources:resources,mechanicSimulator:simulator,mechanicSequences:url('mechanicSequences'),enemyHealth:url('enemyHealth')}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const team=[['a','1511','Quantum'],['s','1506','Imaginary'],['y','1502','Physical'],['w','1513','Quantum']];
 const units=team.map(([id,characterId])=>({id,characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}));
 units[1].resources.mmr=50;
 units[3].resources.fervor=3;
 units[3].control.waveflairEnhancedReady=true;
 const initial={punchline:40,skillPoints:{balance:1,cap:5,thrill:{},transactions:{}},units};
 const params={
  '151104':[1,40,1,0,20,8,1,8,.4,3,10],'151120':[.3,.2],
  '150604':[60,240,.2,.002,3,.004],'150620':[15],
  '150204':[.1],'150201':[.5],'150202':[3,.1,3],'150220':[1,.5,.16,3,5,.1],
  '151304':[10,.4,.72,30,20,1,1],'151321':[.3,.105,10,.09],
 };
 const catalogue={characters:{},character_skills:Object.fromEntries(Object.entries(params).map(([id,row])=>[id,{id,params:[row]}]))};
 const profiles={};
 for(const [id,characterId,element] of team){
  catalogue.characters[characterId]={id:characterId,path:'Elation',element};
  const traceLevels=Object.fromEntries(Object.keys(params).filter(key=>key.startsWith(characterId)).map(key=>[key,1]));
  const stats=Object.entries({ATK:2000,HP:3000,DEF:1000,'CRIT Rate':0,'CRIT DMG':50,Elation:100}).map(([stat,value])=>({stat,value}));
  profiles[id]={id,name:id,characterId,path:'Elation',element,level:80,stats,baseStats:[],traceLevels,majorTraceParams:{},damageEffects:[],settings:DEFAULT_MECHANIC_SETTINGS};
 }
 const ledger={enemies:{boss:{maxHp:1000000,initialHp:1000000,hp:1000000}},batchIds:[],receipts:[]};
 const turn={kind:'combatTurn',unitId:'y',turnId:'t1',boundary:'start'};
 const instant={kind:'ahaInstant',instantId:'mix',ahaUnitId:'a',participants:['a','s','y','w'],consumed:40,enemyId:'boss',enemyCount:1};
 const attack=[{kind:'rankedAction',unitId:'y',mechanicId:'yaoBasic',enemyId:'boss',actionId:'basic'},{kind:'attackCompleted',actionId:'basic'}];
 const boundaries=[{id:'open',steps:[turn]},{id:'basic',steps:attack},{id:'instant',steps:[instant]},{id:'end',steps:[{...turn,boundary:'end'}]}];
 const input={initial,profiles,catalogue,profileBasis:'static',enemies:{boss:DEFAULT_DAMAGE_SCENARIO},ledger,boundaries,instantCritOutcomes:{mix:Array(22).fill(false)}};
 const before=structuredClone(input);
 const result=executeOwnedActionBoundaries(input);
 assert.equal(result.status,'complete',result.warnings.join('; '));
 assert.deepEqual(result.results[2].replay.instants[0].participants,['s','y','w','a']);
 assert.equal(result.state.units[1].resources.mmr,65);
 assert.equal(result.state.units[3].resources.fervor,0);
 assert.equal(result.state.units[3].control.waveflairEnhancedReady,false);
 assert.equal(result.state.skillPoints.balance,2);
 assert.equal(result.state.punchline,4);
 assert.equal(result.state.secondaryQueue.turnHistory[0].closed,true);
 assert.deepEqual(result.health.batchIds,boundaries.map(b=>b.id));
 const receipts=result.health.receipts;
 assert.equal(receipts.length,24);
 assert.equal(receipts[0].damage,450);
 assert.ok(receipts.slice(1).every(r=>r.mode==='explicit'));
 assert.equal(receipts.filter(r=>r.derivedId!==undefined).length,1);
 assert.equal(receipts.at(-1).kind,'true');
 assert.equal(receipts.at(-1).attackerId,'a');
 assert.equal(receipts.at(-1).damage,result.results[2].damage.instantTallies[0].sharePerEnemy);
 assert.equal(result.health.enemies.boss.hp,receipts.reduce((hp,r)=>hp-r.damage,1000000));
 const failed=executeOwnedActionBoundaries({...input,boundaries:[...boundaries,{id:'bad-end',steps:[{...turn,boundary:'end',turnId:'wrong'}]}]});
 assert.equal(failed.results.length,5);
 assert.equal(failed.results[3].status,'complete');
 assert.equal(failed.status,'incomplete');
 assert.deepEqual(failed.state,initial);
 assert.deepEqual(failed.health,ledger);
 assert.deepEqual(failed.activeEffects,[]);
 assert.deepEqual(input,before);
 for(const unknown of [{instantCritOutcomes:{...input.instantCritOutcomes,typo:[true]}},{lootCritOutcomes:{typo:[false]}}]){
  const bad=executeOwnedActionBoundaries({...input,...unknown});
  assert.equal(bad.status,'incomplete');
  assert.deepEqual(bad.health,ledger);
  assert.match(bad.warnings.join(' '),/outcome/i);
 }
 const invalidOutcome=evaluateOwnedCombat({...input,steps:attack,instantCritOutcomes:{typo:[true]},health:{ledger,batchId:'bad'}});
 assert.notEqual(invalidOutcome.status,'complete');
 assert.deepEqual(invalidOutcome.health,ledger);
 const invalidState=evaluateOwnedCombat({...input,initial:{...initial,punchline:-1},steps:attack,health:{ledger,batchId:'invalid-initial'}});
 assert.equal(invalidState.status,'invalid');
 assert.deepEqual(invalidState.health,ledger);
 const truncated=executeOwnedActionBoundaries({...input,instantCritOutcomes:{mix:Array(21).fill(false)}});
 assert.equal(truncated.status,'incomplete');
 assert.deepEqual(truncated.state,initial);
 assert.deepEqual(truncated.health,ledger);
});

test('Staggered two-turn Banger grants expire independently on the modeled recipient clock',async()=>{
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE,advanceTeamResources}=await import(url('elationResources'));
 const make=id=>({id,characterId:id,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]});
 let state={punchline:0,units:[make('1501'),make('1506')]};
 const step=event=>{
  const result=advanceTeamResources(state,event,{});
  assert.deepEqual(result.warnings,[]);
  state=result.state;
 };
 const grant=amount=>step({kind:'bangerGrant',unitId:'1501',amount,duration:2});
 const end=unitId=>step({kind:'turnEnded',unitId});
 grant(20);
 end('1501');
 grant(40);
 end('1506');
 assert.equal(state.units[0].resources.banger,60);
 assert.deepEqual(state.units[0].bangerGrants.map(g=>g.remainingTurns),[1,2]);
 end('1501');
 assert.equal(state.units[0].resources.banger,40);
 end('1501');
 assert.equal(state.units[0].resources.banger,0);
});

test('Sparxie Persona counts Elation allies including self and commits both rewards once',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const steps=[{kind:'rankedAction',unitId:'x',mechanicId:'sparxieUltimate',enemyId:'boss',actionId:'ult'},{kind:'attackCompleted',actionId:'ult'}];
 const skills={'150103':{params:[[2,.5,.6]]}};
 for(const [count,points,thrill] of [[0,2,0],[1,4,1],[2,6,1],[3,10,4],[4,10,4]]){
  const units=['1501','1502','1503','1505'].slice(0,Math.max(count,1)).concat(count<4?['1001']:[]).map((characterId,i)=>({id:i?String(i):'x',characterId,resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}));
  const profiles=Object.fromEntries(units.map(({id,characterId})=>[id,{id,characterId,path:characterId==='1001'?'Preservation':'Elation',traceLevels:{'150103':1},majorTraceParams:id==='x'&&count?{'1501102':[2,4,8,1,1,4]}:{},settings:DEFAULT_MECHANIC_SETTINGS}]));
  const initial={punchline:0,skillPoints:{balance:1,cap:5,thrill:{},transactions:{}},units};
  const run=state=>replayResourceEffects(state,steps,{},[],{queueMode:'explicit',profiles:{},buildAction:()=>[]},undefined,{profiles,skills});
  const r=run(initial);assert.deepEqual(r.warnings,[]);assert.equal(r.state.punchline,points);assert.equal(r.state.skillPoints.thrill.x??0,thrill);
  const duplicate=run(r.state);assert.ok(duplicate.warnings.length);assert.equal(duplicate.state.punchline,points);assert.deepEqual(duplicate.state.skillPoints,r.state.skillPoints);
  const failed=run({...initial,punchline:100000});assert.ok(failed.warnings.length);assert.deepEqual(failed.state.skillPoints,initial.skillPoints);
 }
});

test('Elation conversion thresholds and caps for Sparxie and Yao Guang',async()=>{
 const {majorTraceStatEffects}=await import(url('hsrEffects'));
 for(const [stat,params,cases] of [['ATK',[2000,100,.05,.8],[[2000,0],[2100,5],[3600,80],[4000,80]]],['SPD',[120,.3,1,.01,200],[[119,0],[120,30],[160,70],[320,230],[330,230]]]]){
  const id=stat==='ATK'?'1501':'1502';
  for(const [value,expected] of cases)assert.equal(majorTraceStatEffects(id,{[id+'101']:params},[{stat,value}])[0]?.value??0,expected);
 }
});

test('Panoptic Vision converts total combat Elation once and stacks with existing healing',async()=>{
 const {majorTraceStatEffects}=await import(url('hsrEffects'));
 const trace={'1503101':[2400,.32,100,.03,3600,.2]};
 const convert=(value,params=trace)=>majorTraceStatEffects('1503',params,[{stat:'DEF',value},{stat:'Elation',value:50}]);
 assert.deepEqual(convert(3000,{}),[]);
 for(const [def,boost] of [[2399,10],[2400,16.4],[3000,20],[6000,38],[7000,38]]){
  assert.equal(convert(def).find(x=>x.stat==='Outgoing Healing Boost').value,boost);
 }
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true};
 const sequence=buildMechanicSequence({mechanicId:'pearlSkill',characterId:'1503',skills:{'150302':{params:[[15,.12,240]]}},traceLevels:{'150302':1},settings});
 const result=evaluateMechanicSequence({sequence,stats:[{stat:'DEF',value:3000},{stat:'Outgoing Healing Boost',value:10+convert(3000)[1].value}],enemy:scenario,settings});
 assert.deepEqual(result.supportResults.map(r=>r.value),[780,1560]);
});

test('Deep Learning uses the designated profile for Ice damage only and enforces Path',()=>{
 const settings={...DEFAULT_MECHANIC_SETTINGS,enableAbility:true,archetypeUnitId:'ally',certifiedBanger:true,certifiedBangerPoints:20,archetypeElation:900};
 const ally={id:'ally',name:'Eva',characterId:'1505',path:'Elation',element:'Physical',level:80,stats:[{stat:'Elation',value:200},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}],damageEffects:[],settings:{...settings,merrymakeBonus:0}};
 const input={mechanicId:'pearlNight',characterId:'1503',skills:{'150308':{params:[[1,.08,1,160,.2]]},'150310':{params:[[1,.08,1,160]]},'150303':{params:[[3,.6,20]]}},traceLevels:{'150308':1,'150310':1,'150303':1},settings,teammateProfiles:{ally}};
 const sequence=buildMechanicSequence(input);
 assert.deepEqual(sequence.events.map(e=>[e.attackerUnitId,e.element,e.coefficient]),[[undefined,'Ice',100],[undefined,'Ice',20],['ally','Ice',60]]);
 assert.equal(sequence.events[2].source.abilityId,'150303');
 const enemy={...scenario,attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false};
 const result=evaluateMechanicSequence({sequence,stats:[{stat:'DEF',value:3000},{stat:'Elation',value:0},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:50}],enemy,settings,attackerProfiles:{ally}});
 assert.ok(Math.abs(result.rows.at(-1).average-7535.107*.6*3*(1+100/260)*.5*.9*1.5)<.011);
 assert.deepEqual(result.supportResults.map(r=>r.value),[400,800]);
 for(const change of [{mechanicId:'pearlWave'},{teammateProfiles:{}},{teammateProfiles:{ally:{...ally,characterId:'1503'}}}]){
  assert.equal(buildMechanicSequence({...input,...change}).events.length,0);
 }
 assert.equal(buildMechanicSequence({...input,mechanicId:'pearlWave',teammateProfiles:{ally:{...ally,path:'Hunt'}}}).events.length,2);
});

test('Evanescia pays for Skill once and queued Fox refreshes each enemy after its hits',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder}));
 const {createRankedResourceDispatcher}=await import(builder);
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const initial={punchline:0,skillPoints:{balance:1,cap:5,transactions:{},thrill:{}},units:[{id:'e',characterId:'1505',resources:{...EMPTY_RESOURCES},control:{...EMPTY_CONTROL_STATE},bangerGrants:[]}]};
 const talents={e:{characterId:'1505',params:skills['150504'].params[9]}};
 const ranked={profiles:{e:{id:'e',characterId:'1505',path:'Elation',traceLevels:{'150502':1,'150504':10},majorTraceParams:{'1505102':[.12,3]},settings:{...DEFAULT_MECHANIC_SETTINGS,adjacentTargets:0,foxVulnerability:true}}},skills:{...skills,'150502':{params:[[1,3,1.5,10]]}}};
 const options=createRankedResourceDispatcher({...ranked,queueMode:'explicit',dispatchProfiles:{e:{characterId:'1505',enemyId:'boss',maxEnergy:240,bangerDuration:2}}});
 const run=(state,steps)=>replayResourceEffects(state,steps,talents,[],options,undefined,ranked);
 const action={kind:'rankedAction',actionId:'skill',mechanicId:'evanesciaSkill',unitId:'e',enemyId:'boss'};
 const paid=run(initial,[action,{kind:'attackCompleted',actionId:'skill'}]);
 assert.deepEqual(paid.warnings,[]);assert.equal(paid.state.punchline,10);assert.equal(paid.state.skillPoints.balance,0);
 const denied=run(paid.state,[{...action,actionId:'next'}]);assert.ok(denied.warnings.length);assert.equal(denied.state.punchline,10);
 const gain={kind:'resource',event:{kind:'evanesciaEnergyGain',unitId:'e',amount:300,maxEnergy:240,duration:2}};
 const queued=run(initial,[gain]);
 assert.equal(queued.pendingActions.length,1);assert.equal(queued.state.units[0].resources.accumulatedEnergy,0);assert.equal(queued.state.units[0].resources.banger,100);
 const fox=run(queued.state,[{kind:'dispatchSecondary',expectedId:queued.pendingActions[0].id,enemyIds:['boss','add']}]);
 assert.deepEqual(fox.warnings,[]);assert.equal(fox.replay.active.length,2);
 assert.equal(fox.replay.hits.length,4);assert.ok(fox.replay.hits.every(h=>!h.effects.length&&h.packet.vulnerabilityBonus===undefined));
 assert.equal(fox.state.units[0].resources.accumulatedEnergy,10);
});

test('Aha and both Elation Trailblazers resolve owned targets and paid action rewards once',async()=>{
 const resources=url('elationResources'),builder=url('resourceActionBuilder',{mechanicSequences:url('mechanicSequences')});
 const {replayResourceEffects}=await import(url('resourceReplay',{elationResources:resources,combatAdapter:adapter,lootSequence:url('lootSequence'),resourceActionBuilder:builder}));
 const {EMPTY_RESOURCES,EMPTY_CONTROL_STATE}=await import(resources);
 const unit=(id,characterId,banger)=>({id,characterId,resources:{...EMPTY_RESOURCES,banger},control:{...EMPTY_CONTROL_STATE},bangerGrants:banger?[{points:banger,remainingTurns:2}]:[]});
 const talents={a:{characterId:'1511',params:[1,40,1,0,20,8,1,8,.4,3,10]}};
 for(const form of ['8009','8010']){
  const initial={punchline:0,units:[unit('a','1511',60),unit('t',form,5)],skillPoints:{balance:1,cap:5,transactions:{},thrill:{}}};
  const profiles={a:{id:'a',characterId:'1511',element:'Quantum',path:'Elation',traceLevels:{'151101':1,'151102':1},majorTraceParams:{'1511101':[.2,3,1]},settings:{...DEFAULT_MECHANIC_SETTINGS,allyUnitId:'t',allyElement:'Fire'}},
   t:{id:'t',characterId:form,element:'Lightning',path:'Elation',traceLevels:{[form+'01']:1,[form+'02']:1,[form+'04']:1},majorTraceParams:{},settings:DEFAULT_MECHANIC_SETTINGS}};
  const skills={'151101':{params:[[.7,1]]},'151102':{params:[[.2,.5,0,0,1,1]]},[form+'01']:{params:[[1]]},[form+'02']:{params:[[.6,20]]},[form+'04']:{params:[[10,3,.3]]}};
  const run=(state,unitId,mechanicId,extra={})=>replayResourceEffects(state,[{kind:'rankedAction',actionId:mechanicId,unitId,mechanicId,enemyId:'boss',maxEnergy:100,bangerDuration:2,...extra}],talents,[],undefined,undefined,{profiles,skills});
  const aha=run(initial,'a','ahaSkill');
  assert.deepEqual(aha.warnings,[]);assert.deepEqual(aha.replay.hits.map(h=>h.packet.element),['Quantum','Lightning']);
  assert.equal(aha.state.units[0].resources.wishpower,1);assert.equal(aha.state.skillPoints.balance,1);assert.equal(aha.actionSpRecords[0].effectiveSpent,1);
  assert.equal(run(aha.state,'a','ahaSkill').state.units[0].resources.wishpower,1);
  assert.equal(run(initial,'a','ahaBasic').state.units[0].resources.wishpower,1);
  profiles.a.majorTraceParams={};
  const locked=run(initial,'a','ahaSkill');assert.equal(locked.replay.hits.length,1);assert.equal(locked.state.skillPoints.balance,0);
  profiles.a.majorTraceParams={'1511101':[.2,3,1]};
  profiles.a.settings.allyUnitId='a';assert.equal(run(initial,'a','ahaSkill').timeline.length,0);
  profiles.a.settings.allyUnitId='t';
  assert.equal(run({...initial,skillPoints:{...initial.skillPoints,balance:0}},'a','ahaSkill').timeline.length,0);
  const skill='tb'+form+'Skill';
  const tb=run(initial,'t',skill);assert.deepEqual(tb.warnings,[]);
  assert.equal(tb.replay.hits[1].packet.pointsOverride,60);assert.equal(tb.state.units[1].resources.banger,25);
  assert.equal(tb.state.punchline,3);assert.equal(tb.state.units[1].resources.energy,10);
  const basic=run(tb.state,'t','tb'+form+'Basic',{maxEnergy:15});
  assert.equal(basic.state.units[1].resources.energy,15);assert.equal(basic.state.punchline,6);
  const empty={...initial,units:[initial.units[0],unit('t',form,0)]};
  assert.equal(run(empty,'t',skill).replay.hits.length,1);
  assert.deepEqual(run(initial,'t',skill,{bangerDuration:0}).state,initial);
 }
});
