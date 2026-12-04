import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../src/damagePreview.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {calculateDirectDamage,sanitizeDamageScenario,DEFAULT_DAMAGE_SCENARIO}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));
const stats=[{stat:'ATK',value:2000},{stat:'HP',value:3500},{stat:'DEF',value:1000},{stat:'CRIT Rate',value:50},{stat:'CRIT DMG',value:100},{stat:'Physical DMG',value:20}];
const scenario={...DEFAULT_DAMAGE_SCENARIO,attackerLevel:80,enemyLevel:80,element:'Physical',enemyRes:0,multiplier:100};

test('same-level direct hit multiplies elemental DMG, DEF and unbroken toughness',()=>{
  const result=calculateDirectDamage({stats,scenario});
  assert.equal(result.nonCrit,1080); // 2000 × 1.2 × 0.5 × 1 × 1 × .9
  assert.equal(result.crit,2160);
  assert.equal(result.average,1620);
  assert.equal(result.buckets.find(b=>b.name==='Enemy DEF').value,0.5);
});
test('enemy DEF reduction and DEF ignore are combined within DEF term and capped at 100%',()=>{
  const reduced=calculateDirectDamage({stats,scenario:{...scenario,defReduction:40,defIgnore:60}});
  assert.equal(reduced.nonCrit,2160);
  const extra=calculateDirectDamage({stats,scenario:{...scenario,defReduction:100,defIgnore:80}});
  assert.equal(extra.nonCrit,2160);
});
test('enemy resistance, RES PEN, vulnerability and broken state stay in separate multiplier buckets',()=>{
  const result=calculateDirectDamage({stats,scenario:{...scenario,enemyRes:40,resPen:20,vulnerability:25,broken:true}});
  assert.equal(result.nonCrit,1200); // 2000 × 1.2 × .5 × .8 × 1.25
});
test('typed support damage effects apply to selected direct hit, not sheet stats',()=>{
  const result=calculateDirectDamage({stats,scenario:{...scenario,enemyRes:20},
    effects:[{kind:'resPen',value:20,source:'Yao Guang Ultimate',target:'self'}]});
  assert.equal(result.nonCrit,1080);
  assert.equal(stats[0].value,2000);
});
test('increased DMG bonus is additive with elemental bonus, not a separate multiplier',()=>{
  const result=calculateDirectDamage({stats,scenario:{...scenario,dmgBonus:30}});
  assert.equal(result.nonCrit,1350);
});
test('crit rate is capped for expected value and noncrits cannot be negative',()=>{
  const result=calculateDirectDamage({stats:[...stats.filter(x=>x.stat!=='CRIT Rate'),{stat:'CRIT Rate',value:150}],scenario});
  assert.equal(result.average,result.crit);
  assert.equal(calculateDirectDamage({stats,scenario:{...scenario,multiplier:-1}}),null);
});
test('rejected invalid effects cannot contaminate damage preview',()=>{
  const result=calculateDirectDamage({stats,scenario,effects:[{kind:'resPen',value:Infinity,source:'bad',target:'self'}]});
  assert.equal(result.nonCrit,1080);
  assert.equal(result.warnings.length,1);
});
test('saved scenario values are validated and unknown elements rejected',()=>{
  const settings=sanitizeDamageScenario({enemyLevel:500,element:'Imaginary',multiplier:180,resPen:NaN,broken:true});
  assert.equal(settings.enemyLevel,200);
  assert.equal(settings.multiplier,180);
  assert.equal(settings.element,'Imaginary');
  assert.equal(settings.resPen,0);
  assert.equal(settings.broken,true);
});
