import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/combatAdapter.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {evaluateEffect,evaluateEffects,activateEffect,advanceEffects,readActiveEffects}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(js));
const d={id:'fixture',label:'Fixture',source:{kind:'character',id:'1309',characterId:'1309',formId:'1309',abilityId:'130903'},trigger:'ultimate',recipient:'other_allies',channel:{kind:'stat',stat:'ATK'},formula:{kind:'conversion',stat:'ATK',index:0,flatIndex:1},validation:'verified',stacking:{max:3,mode:'replace',refresh:'reset'},lifetime:{kind:'turns',count:2,clock:'recipient',boundary:'turn_end'},sampling:'snapshot',order:1};
const i={sourceUnitId:'robin',targetUnitId:'dps',sourceCharacterId:'1309',sourceFormId:'1309',targetSide:'ally',event:'ultimate',coefficients:[.2,200],sourceStats:{ATK:3000}};
test('typed source, form, event and target gates',()=>{
 assert.equal(evaluateEffect(d,i).value,800);
 for(const change of [{sourceFormId:'other'},{sourceCharacterId:'other'},{event:'skill'},{targetSide:'enemy'},{targetUnitId:'robin'}])assert.equal(evaluateEffect(d,{...i,...change}).status,'inactive');
 assert.equal(evaluateEffect({...d,validation:'unsupported'},i).status,'unsupported');
 assert.equal(evaluateEffect(d,{...i,sourceStats:{}}).status,'invalid');
 assert.equal(evaluateEffect(d,{...i,coefficients:[.2]}).status,'invalid');
});
test('snapshot and dynamic conversion use different sampling',()=>{
 const snapshot=activateEffect([],d,i).active;
 const dynamic=activateEffect([],{...d,sampling:'dynamic'},i).active;
 assert.equal(readActiveEffects(snapshot,{robin:{ATK:4000}})[0].value,800);
 assert.equal(readActiveEffects(dynamic,{robin:{ATK:4000}})[0].value,1000);
 assert.equal(readActiveEffects(dynamic,{robin:{}})[0].status,'invalid');
});
test('turn duration, source/recipient clocks, and refresh semantics',()=>{
 const active=activateEffect([],d,i).active;
 assert.equal(advanceEffects(active,'turn_end','robin')[0].remaining,2);
 const tick=advanceEffects(active,'turn_end','dps');
 assert.equal(tick[0].remaining,1);
 assert.equal(advanceEffects(tick,'turn_end','dps').length,0);
 assert.equal(activateEffect(tick,d,i).active[0].remaining,2);
 const retain={...d,stacking:{...d.stacking,refresh:'retain'}};
 assert.equal(activateEffect(tick,retain,i).active[0].remaining,1);
 const sourceClock={...d,lifetime:{...d.lifetime,clock:'source',boundary:'turn_start'}};
 const src=activateEffect([],sourceClock,i).active;
 assert.equal(advanceEffects(src,'turn_start','robin')[0].remaining,1);
 assert.equal(active[0].remaining,2);
});
test('stack caps, independent targets and source units, and deterministic order',()=>{
 const stack={...d,formula:{kind:'per_stack',value:8},stacking:{max:2,mode:'add',refresh:'reset'}};
 let a=activateEffect([],stack,i).active;
 a=activateEffect(a,stack,i).active;
 a=activateEffect(a,stack,i).active;
 assert.equal(readActiveEffects(a)[0].value,16);
 a=activateEffect(a,stack,{...i,targetUnitId:'second'}).active;
 a=activateEffect(a,stack,{...i,sourceUnitId:'robin2'}).active;
 assert.equal(a.length,3);
 assert.equal(evaluateEffect(stack,{...i,stacks:1.5}).status,'invalid');
 assert.deepEqual(evaluateEffects([{definition:{...d,id:'later',order:9},input:i},{definition:d,input:i}]).map(x=>x.definition.id),['fixture','later']);
});
test('enemy damage channel is kept separate and rejects ally targets',()=>{
 const enemy={...d,recipient:'enemy',channel:{kind:'damage',stat:'vulnerability'},formula:{kind:'constant',value:20}};
 assert.equal(evaluateEffect(enemy,i).status,'inactive');
 assert.equal(evaluateEffect(enemy,{...i,targetSide:'enemy'}).value,20);
});
