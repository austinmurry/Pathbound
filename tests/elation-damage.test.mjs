import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/elationDamage.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {calculateElationDamage,punchlineMultiplier,ELATION_LEVEL_BASE}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(code));
const stats=[{stat:'ATK',value:3500},{stat:'Elation',value:100},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100},{stat:'Physical DMG',value:500}];
const enemy={attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,broken:false,dmgBonus:0};
const settings={points:0,merrymakeBonus:0,coefficient:100,usingBanger:false,additionalElation:0};
test('Elation gets its own level base and ignores ATK and ordinary physical DMG bonus',()=>{
 const result=calculateElationDamage({stats,enemy,settings});
 const noAtk=calculateElationDamage({stats:stats.map(x=>x.stat==='ATK'?{...x,value:0}:x.stat==='Physical DMG'?{...x,value:0}:x),enemy:{...enemy,dmgBonus:200},settings});
 assert.equal(result.nonCrit,noAtk.nonCrit);
 assert.ok(Math.abs(result.nonCrit-ELATION_LEVEL_BASE[80]*2*.5*.9)<.01);
 assert.equal(result.average,Math.round(result.nonCrit*1.5*10000)/10000);
});
test('Elation punchline multiplier has diminishing increments and has a finite 6x cap',()=>{
 assert.equal(punchlineMultiplier(0),1);
 assert.equal(punchlineMultiplier(240),3.5);
 assert.ok(punchlineMultiplier(480)>3.5);
 assert.ok(punchlineMultiplier(480)<6);
 assert.equal(punchlineMultiplier(-1),null);
 const doubled=calculateElationDamage({stats,enemy,settings:{...settings,points:240}});
 const base=calculateElationDamage({stats,enemy,settings});
 assert.ok(Math.abs(doubled.nonCrit/base.nonCrit-3.5)<.0001);
});
test('Elation crit and vulnerability use separate multipliers, team RES PEN also applies',()=>{
 const result=calculateElationDamage({stats,enemy:{...enemy,enemyRes:20,vulnerability:10},settings,
  effects:[{kind:'resPen',value:20,source:'Yao Guang',target:'self'}]});
 const normal=calculateElationDamage({stats,enemy,settings});
 assert.ok(Math.abs(result.nonCrit/normal.nonCrit-1.1)<.0001);
 assert.ok(result.crit>result.nonCrit);
});
test('unsupported level is not assigned level-80 scaling',()=>{
 assert.equal(calculateElationDamage({stats,enemy:{...enemy,attackerLevel:70},settings}),null);
});

// Independent level-80 reference and manual multipliers in docs/phase-6d-elation.md.
// 7535.107 * 0.2 * 3 * 2 * 1.25 * 0.5 * 0.9; 50% CRIT at +100%.
test('Lv80 independent Elation benchmark and unsupported inputs',()=>{
 const input={stats,enemy,settings:{...settings,coefficient:20,points:60,additionalElation:100,merrymakeBonus:25}};
 const {nonCrit,crit,average}=calculateElationDamage(input);
 assert.deepEqual([nonCrit,crit,average],[5086.1972,10172.3945,7629.2958]);
 for(let level=1;level<80;level++)assert.equal(calculateElationDamage({...input,enemy:{...enemy,attackerLevel:level}}),null);
 for(const bad of [{stats:[...stats,stats[1]]},{stats:[{stat:'CRIT Rate',value:NaN}]},{effects:[{kind:'resPen',value:Infinity}]},{enemy:{...enemy,enemyLevel:0}},{settings:{...settings,coefficient:Number.MAX_VALUE}}]){
  assert.equal(calculateElationDamage({...input,...bad}),null);
 }
});
