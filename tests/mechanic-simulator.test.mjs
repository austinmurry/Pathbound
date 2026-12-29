import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const toModule=(file)=>{
  const source=readFileSync(new URL('../src/'+file+'.ts',import.meta.url),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  return {js,url:'data:text/javascript;base64,'+Buffer.from(js).toString('base64')};
};
const direct=toModule('damagePreview'),special=toModule('specialDamage'),elation=toModule('elationDamage');
let simulator=toModule('mechanicSimulator').js;
for(const [path,url] of [['damagePreview',direct.url],['specialDamage',special.url],['elationDamage',elation.url],['combatAdapter',toModule('combatAdapter').url]]){
  simulator=simulator.replace(new RegExp('from [\'"]\\./'+path+'[\'"]','g'),'from '+JSON.stringify(url));
}
const {evaluateMechanicSequence}=await import('data:text/javascript;base64,'+Buffer.from(simulator).toString('base64'));
const stats=[{stat:'ATK',value:2000},{stat:'HP',value:3000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:100},{stat:'Physical DMG',value:0},{stat:'Lightning DMG',value:0},{stat:'Wind DMG',value:0},{stat:'Elation',value:100}];
const enemy={attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false,dmgBonus:0,multiplier:100,scalingStat:'ATK',element:'Physical'};
const settings={certifiedBanger:true,certifiedBangerPoints:0,punchline:0,merrymakeBonus:0,energyAccumulated:240,skillPointSpent:false,dotTickDamage:1000,dotCount:3,arcanaStacks:7,epiphany:false,adjacentTargets:2,zoneTriggers:0,enableAbility:true};
test('six-hit Evanescia Ultimate totals one inspected-enemy area hit and five random target hits only under explicit scenario',()=>{
 const sequence={title:'Ultimate',events:[
  {kind:'direct',coefficient:160,count:1,label:'area',element:'Physical',target:'inspected',scalingStat:'ATK'},
  {kind:'direct',coefficient:120,count:5,label:'random',element:'Physical',target:'inspected',scalingStat:'ATK'}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings});
 assert.equal(result.rows.length,2);
 assert.equal(result.rows[1].count,5);
 assert.equal(result.inspectedTotal,6840);
});
test('Kafka detonations do not reapply enemy mitigation to already-mitigated DoT ticks',()=>{
 const sequence={title:'Kafka',events:[
  {kind:'detonation',coefficient:75,count:3,label:'detonation',element:'Lightning',target:'inspected',scalingStat:'none'}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy:{...enemy,enemyRes:90,defReduction:0},settings});
 assert.equal(result.inspectedTotal,2250);
 assert.equal(result.rows[0].crit,null);
});
test('Black Swan adjacent damage is reported separately and 7-stack DEF ignore changes main tick',()=>{
 const sequence={title:'Arcana',events:[
  {kind:'dot',coefficient:312,count:1,label:'Arcana main',element:'Wind',target:'inspected',scalingStat:'ATK',defIgnoreBonus:20},
  {kind:'dot',coefficient:180,count:2,label:'Renamed splash',element:'Wind',target:'adjacent',scalingStat:'ATK',defIgnoreBonus:20}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings});
 assert.equal(result.inspectedTotal,3120);
 assert.equal(result.adjacentTotal,3600);
 assert.equal(result.rows[0].crit,null);
});
test('Elation event ignores 500% ordinary Physical DMG bonus and uses a separate crit formula',()=>{
 const sequence={title:'Yao Great Boon',events:[{kind:'elation',coefficient:20,count:2,label:'Great Boon',element:'Physical',target:'inspected',scalingStat:'none',usingBanger:true}],notes:[]};
 const a=evaluateMechanicSequence({sequence,stats,enemy,settings});
 const b=evaluateMechanicSequence({sequence,stats:stats.map(x=>x.stat==='Physical DMG'?{...x,value:500}:x),enemy:{...enemy,dmgBonus:200},settings});
 assert.equal(a.inspectedTotal,b.inspectedTotal);
 assert.ok(a.inspectedTotal>0);
});

test('explicit target metadata and damage family route modifiers independently of labels',()=>{
 const sequence={title:'mixed',notes:[],events:[
  {label:'same label',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected',order:2},
  {label:'same label',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'adjacent',order:1},
  {label:'follow up',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected',isFollowUp:true,order:3}
 ]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings,effects:[
  {kind:'vulnerability',value:20,target:'enemy',source:'single enemy'},
  {kind:'dmgBonus',value:50,target:'self',source:'follow-up bonus',followUpOnly:true}
 ]});
 assert.deepEqual(result.rows.map(r=>r.average),[900,1080,1620]);
 assert.equal(result.adjacentTotal,900);
 assert.equal(result.inspectedTotal,2700);
});
test('invalid packets are explicitly diagnosed, not guessed or evaluated',()=>{
 const sequence={title:'bad',notes:[],events:[
  {label:'bad count',kind:'direct',coefficient:100,count:1.5,element:'Physical',scalingStat:'ATK',target:'inspected'},
  {label:'missing target',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK'},
  {label:'bad scaling',kind:'elation',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'}
 ]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings});
 assert.equal(result.rows.length,0);
 assert.equal(result.diagnostics.length,3);
 assert.ok(result.diagnostics.every(x=>x.status==='invalid'));
});
test('family-specific modifiers cannot leak into another damage category',()=>{
 const sequence={title:'mixed',notes:[],events:[
  {label:'direct',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'},
  {label:'dot',kind:'dot',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'},
  {label:'detonation',kind:'detonation',coefficient:100,count:1,element:'Physical',scalingStat:'none',target:'inspected'}
 ]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings,effects:[
  {kind:'dmgBonus',value:100,target:'self',source:'DoT only',damageKinds:['dot']},
  {kind:'resPen',value:20,target:'self',source:'direct only',damageKinds:['direct']}
 ]});
 assert.deepEqual(result.rows.map(r=>r.average),[1080,1800,1000]);
});

test('explicit lifecycle replay changes damage across actions, expires and isolates targets',()=>{
 const packet={label:'hit',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'};
 const buff={id:'fixture',label:'ATK conversion',source:{kind:'manual',id:'fixture'},trigger:'ultimate',recipient:'other_allies',channel:{kind:'stat',stat:'ATK'},formula:{kind:'conversion',stat:'ATK',index:0},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:1,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:0};
 const hit={kind:'hit',packet,attackerId:'dps',enemyId:'enemy'};
 const result=evaluateMechanicSequence({sequence:{title:'replay',events:[],notes:[]},stats,enemy,settings,timeline:[
  hit,{kind:'activate',definition:buff,input:{sourceUnitId:'support',targetUnitId:'dps',targetSide:'ally',event:'ultimate',coefficients:[.2],sourceStats:{ATK:3000}}},
  {...hit,packet:{...packet,count:2}},
  {kind:'stats',unitId:'support',stats:{ATK:5000}},hit,
  {...hit,attackerId:'other'},
  {kind:'turn',event:'turn_end',unitId:'dps'},hit
 ]});
 assert.deepEqual(result.rows.map(r=>r.average),[900,1170,1170,1170,900,900]);
 assert.equal(result.activeEffects.length,0);
});
test('dynamic enemy modifiers recalculate and stay on the exact enemy',()=>{
 const packet={label:'hit',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'};
 const def={id:'fixture',label:'vulnerability',source:{kind:'manual',id:'fixture'},trigger:'skill',recipient:'enemy',channel:{kind:'damage',stat:'vulnerability'},formula:{kind:'conversion',stat:'ATK',index:0},validation:'verified',stacking:{max:1,mode:'replace',refresh:'reset'},lifetime:{kind:'scenario'},sampling:'dynamic',order:0};
 const hit={kind:'hit',packet,attackerId:'dps',enemyId:'enemy'};
 const result=evaluateMechanicSequence({sequence:{title:'replay',events:[],notes:[]},stats,enemy,settings,timeline:[
  {kind:'activate',definition:def,input:{sourceUnitId:'support',targetUnitId:'enemy',targetSide:'enemy',event:'skill',coefficients:[.01],sourceStats:{ATK:2000}}},
  hit,{kind:'stats',unitId:'support',stats:{ATK:4000}},hit,{...hit,enemyId:'other'}
 ]});
 assert.deepEqual(result.rows.map(r=>r.average),[1080,1260,900]);
});

test('explicit replay profiles use each attacker and target independently and reject missing profiles',()=>{
 const packet={label:'hit',kind:'direct',coefficient:100,count:1,element:'Physical',scalingStat:'ATK',target:'inspected'};
 const hit=(attackerId,enemyId)=>({kind:'hit',packet,attackerId,enemyId});
 const result=evaluateMechanicSequence({sequence:{title:'profiles',events:[],notes:[]},stats,enemy,settings,timeline:[hit('a','x'),hit('b','y'),hit('a','missing')],
 attackerProfiles:{a:{stats:[{stat:'ATK',value:2000}],level:80},b:{stats:[{stat:'ATK',value:1000}],level:80}},
 enemyProfiles:{x:enemy,y:{...enemy,enemyRes:20,broken:true}}});
 assert.deepEqual(result.rows.map(r=>r.average),[900,400]);
 assert.equal(result.diagnostics.length,1);
});

test('Great Boon compares Elation while preserving the ally’s saved Merrymake and CRIT',()=>{
 const packet={label:'Great Boon',kind:'elation',element:'Ice',target:'inspected',scalingStat:'none',count:1,coefficient:20,usingBanger:true,attackerUnitId:'ally',useCasterElationFloor:true};
 const caster=[{stat:'Elation',value:200},{stat:'CRIT Rate',value:100},{stat:'CRIT DMG',value:500}];
 const ally={stats:[{stat:'Elation',value:100},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100}],level:80,settings:{merrymakeBonus:25}};
 const run=profile=>evaluateMechanicSequence({sequence:{title:'Boon',events:[packet],notes:[]},stats:caster,enemy,settings:{...settings,certifiedBangerPoints:60,punchline:240,merrymakeBonus:99},attackerProfiles:{ally:profile}}).rows[0];
 const row=run(ally);
 assert.deepEqual([row.nonCrit,row.crit,row.average],[5086.2,10172.39,7629.3]);
 assert.equal(run({...ally,merrymakeBonus:0}).average,6103.44);
 assert.equal(run({...ally,settings:{merrymakeBonus:0}}).average,6103.44);
 assert.equal(run({...ally,stats:ally.stats.map(s=>s.stat==='Elation'?{...s,value:300}:s)}).average,10172.39);
});
