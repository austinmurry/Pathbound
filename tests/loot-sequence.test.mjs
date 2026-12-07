import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const js=ts.transpileModule(readFileSync(new URL('../src/lootSequence.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {evaluateLootSequence,expectedLootProcs}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const base={state:{chance:1,skillPoints:5,punchline:39},params:[60,0,.9,.2,.2,3,2],godmode:true,banger:true,enemyCount:3,skillPointCap:5};
test('success decays chance; failure preserves it; rewards use correct amounts and split coefficient',()=>{
 const r=evaluateLootSequence({...base,attempts:[{roll:.99,reward:'bean'},{roll:.5},{roll:.1,reward:'egg'},{roll:.01,reward:'sword',totalDamage:30000,highestHpEnemyId:'boss'}]});
 assert.deepEqual(r.warnings,[]);assert.deepEqual(r.rows.map(x=>x.triggered),[true,false,true,true]);
 assert.ok(Math.abs(r.rows[2].chance-.2)<1e-12);
 assert.ok(Math.abs(r.state.chance-.008)<1e-12);
 assert.equal(r.rows[0].coefficient,30);assert.equal(r.rows[2].skillPointsRecovered,2);
 assert.equal(r.rows[3].trueDamage,6000);assert.equal(r.rows[3].targetId,'boss');
 assert.equal(r.state.skillPoints,3);assert.equal(r.state.punchline,42);
 assert.equal(base.state.skillPoints,5);
});
test('inactive state consumes paid SP without procs; missing reward or target fails closed',()=>{
 assert.equal(evaluateLootSequence({...base,banger:false,attempts:[{roll:0}]}).state.skillPoints,4);
 assert.equal(evaluateLootSequence({...base,godmode:false,attempts:[{roll:0}]}).rows[0].triggered,false);
 assert.equal(evaluateLootSequence({...base,attempts:[{roll:0}]}).state.skillPoints,5);
 assert.equal(evaluateLootSequence({...base,attempts:[{roll:0,reward:'sword',totalDamage:100}]}).rows.length,0);
 assert.equal(evaluateLootSequence({...base,state:{...base.state,skillPoints:0},attempts:[{roll:0,reward:'bean'}]}).rows.length,0);
 assert.equal(evaluateLootSequence({...base,state:{...base.state,chance:.04},resetChance:true,attempts:[{roll:.9,reward:'bean'}]}).rows[0].triggered,true);
});
test('exact fixed-attempt expectation uses conditional probability, not linear decay per attempt',()=>{
 assert.equal(expectedLootProcs(0,1,.2),0);
 assert.equal(expectedLootProcs(1,1,.2),1);
 assert.ok(Math.abs(expectedLootProcs(2,1,.2)-1.2)<1e-12);
 assert.ok(Math.abs(expectedLootProcs(3,1,.2)-1.368)<1e-12);
 assert.equal(expectedLootProcs(5,1,1),5);
 assert.equal(expectedLootProcs(101,1,.2),null);
});
