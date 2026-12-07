import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const code=ts.transpileModule(readFileSync(new URL('../src/relicRules.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const {resolveRelicSet,resolveEquippedSets,readRelicSetId,relicSetMetadata,relicSetFitsSlot,relicSetsForSlot}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const catalogue={'113':{id:'113',name:'Longevous Disciple'},'314':{id:'314',name:'Izumo Gensei and Takama Divine Realm'}};
test('legacy normalized name and explicit stable ID resolve identically',()=>{
 assert.equal(resolveRelicSet({set_name:'longevous-disciple'},catalogue).id,'113');
 assert.equal(resolveRelicSet({game_relic_set_id:'314',set_name:'old label'},catalogue).id,'314');
 assert.equal(resolveRelicSet({game_relic_set_id:'999',set_name:'Longevous Disciple'},catalogue),null);
});
test('unknown or ambiguous set names fail closed but do not discard relic records',()=>{
 const data={...catalogue,'999':{id:'999',name:'Longevous-Disciple'}};
 const relics=[{set_name:'Longevous Disciple'},{set_name:'unknown'},{game_relic_set_id:'113'},{game_relic_set_id:'113'}];
 const result=resolveEquippedSets(relics,data);
 assert.deepEqual(result.ids,['113','113']);
 assert.equal(result.warnings.length,2);
 assert.equal(relics.length,4);
});
test('persisted metadata survives unrelated edits and wins over renamed set labels',()=>{
 const meta=relicSetMetadata({imported:true},'113');
 assert.deepEqual(meta,{imported:true,game_relic_set_id:'113'});
 assert.equal(readRelicSetId({source_metadata:meta}),'113');
 assert.equal(resolveRelicSet({set_name:'new localized label',source_metadata:meta},catalogue).id,'113');
 assert.deepEqual(relicSetMetadata(meta,null),{imported:true});
 assert.equal(resolveRelicSet({set_name:'Longevous Disciple',source_metadata:{game_relic_set_id:'unknown'}},catalogue),null);
});

test('cavern and planar catalogue sets are mutually exclusive by equipment slot',()=>{
 const sets={...catalogue,'318':{id:'318',name:'BananAmusement'},'117':{id:'117',name:'Pioneer'},'999':{id:'999',name:'Unknown future family'}};
 for(const slot of ['head','hands','body','feet']){
  assert.deepEqual(relicSetsForSlot(sets,slot).map(x=>x.id),['113','117']);
  assert.equal(relicSetFitsSlot('314',slot),false);
 }
 for(const slot of ['sphere','rope']){
  assert.deepEqual(relicSetsForSlot(sets,slot).map(x=>x.id),['318','314']);
  assert.equal(relicSetFitsSlot('113',slot),false);
 }
 assert.deepEqual(relicSetsForSlot(sets,'cone'),[]);
});
