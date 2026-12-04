import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../src/specialDamage.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {calculateSpecialDamage,sanitizeSpecialScenario,DEFAULT_SPECIAL_SCENARIO,BREAK_LEVEL_MULTIPLIERS}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));
const stats=[{stat:'ATK',value:2000},{stat:'CRIT Rate',value:100},{stat:'CRIT DMG',value:300},{stat:'Physical DMG',value:20},{stat:'Break Effect',value:200}];
const enemy={attackerLevel:80,enemyLevel:80,enemyRes:0,defReduction:0,defIgnore:0,resPen:0,vulnerability:0,dmgBonus:0,broken:false};

test('ability DoT uses regular damage formula without CRIT despite 100% CRIT rate',()=>{
 const result=calculateSpecialDamage({stats,enemy,scenario:{...DEFAULT_SPECIAL_SCENARIO,kind:'dot',attackMultiplier:100,scalingStat:'ATK',dotElement:'Physical'}});
 assert.equal(result.damage,1080); // 2000 * 1.2 * 0.5 * 0.9
});
test('super break level80 200% BE and 30 eligible toughness produces 16954 baseline',()=>{
 const result=calculateSpecialDamage({stats,enemy:{...enemy,broken:true},scenario:{...DEFAULT_SPECIAL_SCENARIO,kind:'superBreak',sourceEnabled:true,eligibleToughness:30}});
 assert.ok(Math.abs(result.damage-16953.98985)<.01);
 assert.equal(result.components.find(x=>x.label==='Toughness state').value,1);
});
test('super break is gated behind explicit enabling ability and Broken target',()=>{
 const active={...DEFAULT_SPECIAL_SCENARIO,kind:'superBreak',sourceEnabled:true};
 assert.equal(calculateSpecialDamage({stats,enemy:{...enemy,broken:true},scenario:{...active,sourceEnabled:false}}),null);
 assert.equal(calculateSpecialDamage({stats,enemy,scenario:active}),null);
 const exception=calculateSpecialDamage({stats,enemy,scenario:{...active,allowPreBreak:true}});
 assert.ok(exception.damage>0);
 assert.ok(exception.damage<calculateSpecialDamage({stats,enemy:{...enemy,broken:true},scenario:active}).damage);
});
test('initial Fire Break at displayed 120 max Toughness includes 0.9 broken transition factor',()=>{
 const scenario={...DEFAULT_SPECIAL_SCENARIO,kind:'weaknessBreak',dotElement:'Fire',maxToughness:120,sourceEnabled:true};
 const result=calculateSpecialDamage({stats,enemy,scenario});
 assert.ok(Math.abs(result.damage-35603.378685)<.01);
 assert.equal(calculateSpecialDamage({stats,enemy:{...enemy,broken:true},scenario}),null);
});
test('Break and Super Break do not inherit ordinary elemental DMG or non-Break DMG bonuses',()=>{
 const scenario={...DEFAULT_SPECIAL_SCENARIO,kind:'superBreak',sourceEnabled:true};
 const base=calculateSpecialDamage({stats,enemy:{...enemy,broken:true},scenario}).damage;
 const buffed=calculateSpecialDamage({stats:[...stats.filter(x=>x.stat!=='Physical DMG'),{stat:'Physical DMG',value:400}],enemy:{...enemy,broken:true,dmgBonus:300},scenario}).damage;
 assert.equal(buffed,base);
});
test('RES penetration from automatic teammate source carries into special damage',()=>{
 const scenario={...DEFAULT_SPECIAL_SCENARIO,kind:'superBreak',sourceEnabled:true};
 const base=calculateSpecialDamage({stats,enemy:{...enemy,broken:true,enemyRes:20},scenario}).damage;
 const pen=calculateSpecialDamage({stats,enemy:{...enemy,broken:true,enemyRes:20},scenario,effects:[{kind:'resPen',value:20,source:'Yao Guang Ultimate',target:'self'}]}).damage;
 assert.ok(pen>base);
});
test('input validation and snapshot recovery do not inject nonfinite coefficients',()=>{
 assert.equal(BREAK_LEVEL_MULTIPLIERS[80],3767.5533);
 const config=sanitizeSpecialScenario({kind:'superBreak',maxToughness:Infinity,sourceEnabled:true,eligibleToughness:30});
 assert.equal(config.maxToughness,120);
 assert.equal(config.kind,'superBreak');
 assert.equal(calculateSpecialDamage({stats,enemy,scenario:{...config,levelMultiplier:NaN}}),null);
});
