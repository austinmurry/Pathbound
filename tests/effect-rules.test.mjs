import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const adapterSource=readFileSync(new URL('../src/combatAdapter.ts',import.meta.url),'utf8');
const adapterJS=ts.transpileModule(adapterSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const adapterURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(adapterJS);
const source=readFileSync(new URL('../src/effectRules.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/combatAdapter['"]/, `from ${JSON.stringify(adapterURL)}`);
const {COMBAT_RULES,evaluateRules,rulesForSource}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));

test('registry IDs, conditions and targets are explicit and unique',()=>{
  assert.equal(new Set(COMBAT_RULES.map(x=>x.id)).size,COMBAT_RULES.length);
  for(const rule of COMBAT_RULES){
    assert.ok(rule.condition);
    assert.ok(rule.scope);
    assert.ok(rule.sourceId);
    assert.ok(rule.operation);
  }
});
test('relic conditions require the set and minimum piece count',()=>{
  const settings={longevousStacks:2,pioneerTriggered:true,izumoSamePath:true,bananaSummon:true};
  assert.deepEqual(evaluateRules({sets:['Longevous Disciple','Longevous Disciple','Longevous Disciple'],conditions:settings}),[]);
  const all=evaluateRules({sets:Array(4).fill('Longevous Disciple'),conditions:settings});
  assert.equal(all.length,1);
  assert.equal(all[0].value,16);
  assert.equal(all[0].scope,'self');
  assert.equal(all[0].duration,'2 turns');
});
test('different team contexts activate independent equipment rules',()=>{
  const izumo=['Izumo Gensei and Takama Divine Realm','Izumo Gensei and Takama Divine Realm'];
  assert.equal(evaluateRules({sets:izumo,conditions:{izumoSamePath:true}})[0].value,12);
  assert.equal(evaluateRules({sets:izumo,conditions:{izumoSamePath:false}}).length,0);
});
test('superimposition-dependent rules read indexed coefficients only',()=>{
  const rank={21003:{params:[[0.16,0.12],[0.2,0.15],[0.24,0.18]]}};
  const base={sets:[],conditions:{onlySilenceFewEnemies:true},lightConeId:'21003',lightConeRanks:rank};
  assert.equal(evaluateRules({...base,superimposition:2})[0].value,15);
  assert.equal(evaluateRules({...base,superimposition:4}).length,0);
  assert.equal(evaluateRules({...base,superimposition:2,lightConePathEligible:false}).length,0);
  assert.equal(rulesForSource('light_cone','21003').length,1);
});
test('invalid runtime conditions and missing coefficients do not silently apply effects',()=>{
  const rules=[{id:'test',source:'relic',sourceId:'A',requiredPieces:2,title:'Test',condition:'longevousStacks',stat:'ATK%',scope:'self',operation:'stacked',perStack:10,maxStacks:2}];
  const context={sets:['A','A'],conditions:{longevousStacks:9}};
  assert.equal(evaluateRules(context,rules)[0].value,20);
  assert.equal(evaluateRules({...context,conditions:{longevousStacks:NaN}},rules).length,0);
});

test('stable numeric set IDs drive existing conditional bonuses',()=>{
 assert.equal(evaluateRules({sets:['113','113','113','113'],conditions:{longevousStacks:2}})[0].value,16);
 assert.equal(evaluateRules({sets:['314','314'],conditions:{izumoSamePath:true}})[0].value,12);
 assert.equal(rulesForSource('relic','318')[0].legacyName,'The Wondrous BananAmusement Park');
});