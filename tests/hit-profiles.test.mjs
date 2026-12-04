import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const file=readFileSync(new URL('../src/hitProfiles.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {HIT_PROFILES,resolveHitProfile}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));
const skills={
 '150502':{params:[[1,1.5,.75,10],[1,1.65,.825,10]]},
 '121701':{params:[[.25],[.30]]},
 '150201':{params:[[.45,.15]]}
};
test('Evanescia primary and adjacent skill hits use different indexed coefficients',()=>{
  const main=resolveHitProfile('150502:primary','1505',skills,{'150502':2});
  const adjacent=resolveHitProfile('150502:adjacent','1505',skills,{'150502':2});
  assert.equal(main.multiplier,165);
  assert.equal(adjacent.multiplier,82.5);
  assert.equal(main.profile.scalingStat,'ATK');
});
test('Huohuo basic scales from HP and Wind element',()=>{
  const hit=resolveHitProfile('121701:primary','1217',skills,{'121701':1});
  assert.equal(hit.multiplier,25);
  assert.equal(hit.profile.scalingStat,'HP');
  assert.equal(hit.profile.element,'Wind');
});
test('missing ability levels, unrelated character profiles, and bad levels do not guess coefficients',()=>{
  assert.equal(resolveHitProfile('150502:primary','1505',skills,{}),null);
  assert.equal(resolveHitProfile('150502:primary','1217',skills,{'150502':1}),null);
  assert.equal(resolveHitProfile('150502:primary','1505',skills,{'150502':30}),null);
  assert.equal(HIT_PROFILES.length,5);
});
