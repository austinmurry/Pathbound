import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../src/hsrEffects.ts',import.meta.url),'utf8');
const output=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {propertyEffects,isStatTrace,traceEffects,coneEffects,unlockedTraceIds}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(output));

test('all characters share one typed static trace-stat mapping',()=>{
  const tree={
    '1505208':{id:'1505208',max_level:1,levels:[{promotion:6,properties:[{type:'SpeedDelta',value:3}]}]},
    '1505207':{id:'1505207',max_level:1,levels:[{promotion:5,properties:[{type:'CriticalChanceBase',value:0.04}]}]}
  };
  const ids=['1505208','1505207'];
  assert.ok(isStatTrace(tree['1505208']));
  const unlocked={'1505208':true,'1505207':true};
  assert.equal(traceEffects(ids,tree,unlocked,6).length,2);
  assert.deepEqual(traceEffects(ids,tree,unlocked,6).map(x=>({stat:x.stat,value:x.value})),[
    {stat:'SPD',value:3},{stat:'CRIT Rate',value:4}
  ]);
  assert.equal(traceEffects(ids,tree,unlocked,5).some(x=>x.stat==='SPD'),false);
  assert.equal(unlockedTraceIds({unrelated:true,'1505208':true}).has('unrelated'),false);
});

test('all Light Cones use superimposition-specific property table',()=>{
  const rank={id:'21064',properties:[
    [{type:'ElationDamageAddedRatioBase',value:.12}],
    [{type:'ElationDamageAddedRatioBase',value:.14}],
    [{type:'ElationDamageAddedRatioBase',value:.16}],
    [{type:'ElationDamageAddedRatioBase',value:.18}],
    [{type:'ElationDamageAddedRatioBase',value:.20}]
  ]};
  assert.equal(coneEffects(rank,5)[0].value,20);
  assert.equal(coneEffects(rank,1)[0].value,12);
  assert.deepEqual(coneEffects(rank,0),[]);
});

test('unknown new mechanics never silently create an invented stat bonus',()=>{
  assert.deepEqual(propertyEffects([{type:'UnrecognizedSpecialMechanic',value:100}], 'source'),[]);
});
