import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';

// This project runs its production build via TypeScript. Unit-test the pure
// combat module without requiring a browser or Supabase connection.
const adapterSource=readFileSync(new URL('../src/combatAdapter.ts',import.meta.url),'utf8');
const adapterJS=ts.transpileModule(adapterSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const adapterURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(adapterJS);
const source=readFileSync(new URL('../src/combatStats.ts',import.meta.url),'utf8');
const ruleSource=readFileSync(new URL('../src/effectRules.ts',import.meta.url),'utf8');
const ruleJS=ts.transpileModule(ruleSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/combatAdapter['"]/, `from ${JSON.stringify(adapterURL)}`);
const ruleURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(ruleJS);
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/effectRules['"]/,`from ${JSON.stringify(ruleURL)}`);
const {calculateCombat,combatSetConditions,conditionalConeEffects,sanitizeScenario,DEFAULT_CONDITIONS}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));
const sheet={
  stats:[{stat:'HP',value:3000},{stat:'ATK',value:2000},{stat:'DEF',value:1000},{stat:'SPD',value:134},{stat:'CRIT Rate',value:70},{stat:'CRIT DMG',value:130}],
  rawStats:[{stat:'HP',value:3000.2},{stat:'ATK',value:2000.6},{stat:'DEF',value:1000.8},{stat:'SPD',value:134},{stat:'CRIT Rate',value:70},{stat:'CRIT DMG',value:130}],
  base:[{stat:'HP',value:1500},{stat:'ATK',value:1000},{stat:'DEF',value:600},{stat:'SPD',value:100}]
};
const read=(result,stat)=>result.stats.find(v=>v.stat===stat)?.value;
test('combat buffs do not mutate original sheet',()=>{
  const before=structuredClone(sheet);
  const result=calculateCombat(sheet,[],DEFAULT_CONDITIONS,[{id:'1',label:'ATK buff',stat:'ATK%',value:40,enabled:true}]);
  assert.equal(read(result,'ATK'),2400);
  assert.deepEqual(sheet,before);
});
test('percentage buffs scale combined base, not total stat',()=>{
  const result=calculateCombat(sheet,[],DEFAULT_CONDITIONS,[{id:'1',label:'HP buff',stat:'HP%',value:20,enabled:true}]);
  assert.equal(read(result,'HP'),3300);
});
test('SPD percentage scales base and flat speed adds separately',()=>{
  const result=calculateCombat(sheet,[],DEFAULT_CONDITIONS,[
    {id:'1',label:'SPD percent',stat:'SPD%',value:6,enabled:true},
    {id:'2',label:'Flat SPD',stat:'SPD',value:5,enabled:true}
  ]);
  assert.equal(read(result,'SPD'),145);
});
test('only matching complete equipment sets activate conditions',()=>{
  const full=Array(4).fill('Longevous Disciple');
  assert.equal(combatSetConditions(full,{...DEFAULT_CONDITIONS,longevousStacks:2})[0].value,16);
  assert.equal(combatSetConditions(full.slice(0,3),{...DEFAULT_CONDITIONS,longevousStacks:2}).length,0);
  assert.equal(combatSetConditions(['Izumo Gensei and Takama Divine Realm','Izumo Gensei and Takama Divine Realm'],{...DEFAULT_CONDITIONS,izumoSamePath:true})[0].value,12);
});
test('conditional set stats and manual critical buffs add to sheet',()=>{
  const result=calculateCombat(sheet,Array(4).fill('Pioneer Diver of Dead Waters'),{...DEFAULT_CONDITIONS,pioneerTriggered:true},[
    {id:'1',label:'Ally buff',stat:'CRIT Rate',value:20,enabled:true},
    {id:'2',label:'Disabled',stat:'CRIT DMG',value:99,enabled:false}
  ]);
  assert.equal(read(result,'CRIT Rate'),94);
  assert.equal(read(result,'CRIT DMG'),130);
});
test('invalid buffs are rejected instead of changing displayed totals',()=>{
  const result=calculateCombat(sheet,[],DEFAULT_CONDITIONS,[{id:'bad',label:'invalid',stat:'ATK%',value:Infinity,enabled:true}]);
  assert.equal(read(result,'ATK'),2000);
  assert.equal(result.errors.length,1);
});

test('Only Silence Remains trigger uses selected superimposition rank',()=>{
  const context={characterId:'1001',eidolons:0,lightConeId:'21003',superimposition:2,gameData:{light_cone_ranks:{'21003':{params:[[0.16,0.12],[0.20,0.15]]}}}};
  const result=calculateCombat(sheet,[],{...DEFAULT_CONDITIONS,onlySilenceFewEnemies:true},[],context);
  assert.equal(read(result,'CRIT Rate'),85);
  assert.equal(conditionalConeEffects(context,DEFAULT_CONDITIONS).length,0);
});
test('Cruising triggers use separate low HP and defeat conditions',()=>{
  const context={characterId:'1001',eidolons:0,lightConeId:'24001',superimposition:1,gameData:{light_cone_ranks:{'24001':{params:[[0.08,0.5,0.08,0.20,2]]}}}};
  const result=calculateCombat(sheet,[],{...DEFAULT_CONDITIONS,cruisingLowHp:true,cruisingDefeat:true},[],context);
  assert.equal(read(result,'CRIT Rate'),78);
  assert.equal(read(result,'ATK'),2200);
});
test('permanent character Eidolon does not double apply in combat',()=>{
  const context={characterId:'1505',eidolons:2};
  const result=calculateCombat(sheet,[],DEFAULT_CONDITIONS,[],context);
  assert.equal(read(result,'CRIT DMG'),130);
});
test('saved scenarios sanitize malformed buffs and restore valid ones',()=>{
  const restored=sanitizeScenario({conditions:{longevousStacks:9,cruisingLowHp:true},buffs:[
    {id:'ok',label:'Robin skill',stat:'ATK%',value:40,enabled:true},
    {id:'bad',label:'Fake',stat:'ATK%',value:Infinity,enabled:true}
  ]});
  assert.equal(restored.conditions.longevousStacks,2);
  assert.equal(restored.conditions.cruisingLowHp,true);
  assert.equal(restored.buffs.length,1);
  assert.equal(restored.buffs[0].label,'Robin skill');
});

test('off-path Light Cone never activates conditional passive',()=>{
  const context={characterId:'1505',eidolons:0,lightConeId:'21003',lightConePathEligible:false,superimposition:1,gameData:{light_cone_ranks:{'21003':{params:[[0.16,0.12]]}}}};
  const result=calculateCombat(sheet,[],{...DEFAULT_CONDITIONS,onlySilenceFewEnemies:true},[],context);
  assert.equal(read(result,'CRIT Rate'),70);
  assert.equal(result.effects.length,0);
});
