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
for(const [path,url] of [['damagePreview',direct.url],['specialDamage',special.url],['elationDamage',elation.url]]){
  simulator=simulator.replace(new RegExp('from [\'"]\\./'+path+'[\'"]','g'),'from '+JSON.stringify(url));
}
const {evaluateMechanicSequence}=await import('data:text/javascript;base64,'+Buffer.from(simulator).toString('base64'));
const stats=[{stat:'ATK',value:2000},{stat:'HP',value:3000},{stat:'CRIT Rate',value:0},{stat:'CRIT DMG',value:100},{stat:'Physical DMG',value:0},{stat:'Lightning DMG',value:0},{stat:'Wind DMG',value:0},{stat:'Elation',value:100}];
const enemy={attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false,dmgBonus:0,multiplier:100,scalingStat:'ATK',element:'Physical'};
const settings={certifiedBanger:true,certifiedBangerPoints:0,punchline:0,merrymakeBonus:0,energyAccumulated:240,skillPointSpent:false,dotTickDamage:1000,dotCount:3,arcanaStacks:7,epiphany:false,adjacentTargets:2,zoneTriggers:0,enableAbility:true};
test('six-hit Evanescia Ultimate totals one inspected-enemy area hit and five random target hits only under explicit scenario',()=>{
 const sequence={title:'Ultimate',events:[
  {kind:'direct',coefficient:160,count:1,label:'area',element:'Physical',scalingStat:'ATK'},
  {kind:'direct',coefficient:120,count:5,label:'random',element:'Physical',scalingStat:'ATK'}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings});
 assert.equal(result.rows.length,2);
 assert.equal(result.rows[1].count,5);
 assert.equal(result.inspectedTotal,6840);
});
test('Kafka detonations do not reapply enemy mitigation to already-mitigated DoT ticks',()=>{
 const sequence={title:'Kafka',events:[
  {kind:'detonation',coefficient:75,count:3,label:'detonation',element:'Lightning',scalingStat:'none'}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy:{...enemy,enemyRes:90,defReduction:0},settings});
 assert.equal(result.inspectedTotal,2250);
 assert.equal(result.rows[0].crit,null);
});
test('Black Swan adjacent damage is reported separately and 7-stack DEF ignore changes main tick',()=>{
 const sequence={title:'Arcana',events:[
  {kind:'dot',coefficient:312,count:1,label:'Arcana main',element:'Wind',scalingStat:'ATK',defIgnoreBonus:20},
  {kind:'dot',coefficient:180,count:2,label:'Arcana · each adjacent enemy',element:'Wind',scalingStat:'ATK',defIgnoreBonus:20}
 ],notes:[]};
 const result=evaluateMechanicSequence({sequence,stats,enemy,settings});
 assert.equal(result.inspectedTotal,3120);
 assert.equal(result.adjacentTotal,3600);
 assert.equal(result.rows[0].crit,null);
});
test('Elation event ignores 500% ordinary Physical DMG bonus and uses a separate crit formula',()=>{
 const sequence={title:'Yao Great Boon',events:[{kind:'elation',coefficient:20,count:2,label:'Great Boon',element:'Physical',scalingStat:'none',usingBanger:true}],notes:[]};
 const a=evaluateMechanicSequence({sequence,stats,enemy,settings});
 const b=evaluateMechanicSequence({sequence,stats:stats.map(x=>x.stat==='Physical DMG'?{...x,value:500}:x),enemy:{...enemy,dmgBonus:200},settings});
 assert.equal(a.inspectedTotal,b.inspectedTotal);
 assert.ok(a.inspectedTotal>0);
});
