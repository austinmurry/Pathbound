import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/gameDataIntegrity.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText;
const {validateGameData,gamePathLabel,gameElementLabel,REQUIRED_GAME_INDEXES}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
function fixture(){
 return {
  characters:{
   '8001':{id:'8001',name:'{NICKNAME}',path:'Warrior',element:'Physical',skills:['s1'],ranks:['r1'],skill_trees:['t1']},
   '8002':{id:'8002',name:'{NICKNAME}',path:'Knight',element:'Fire',skills:['s2'],ranks:['r2'],skill_trees:['t2']}
  },
  character_promotions:{'8001':{values:[{}]},'8002':{values:[{}]}},
  light_cones:{'21001':{id:'21001',name:'Test LC',path:'Warrior'}},
  light_cone_promotions:{'21001':{values:[{}]}},
  relic_sets:{'a':{id:'a',name:'Test Set'}},
  character_skill_trees:{t1:{id:'t1'},t2:{id:'t2'}},
  light_cone_ranks:{'21001':{id:'21001',params:[[],[],[],[],[]]}},
  character_skills:{s1:{id:'s1',name:'Statless trace'},s2:{id:'s2',name:'Skill',params:[[1]]}},
  character_ranks:{r1:{id:'r1'},r2:{id:'r2'}}
 };
}
test('full indexed schema passes reference checks without requiring coefficients for non-scaling skills',()=>{
 const result=validateGameData(fixture());
 assert.equal(result.safeToUse,true);
 assert.equal(result.errors.length,0);
 assert.equal(result.counts.characters,2);
 assert.equal(result.warnings.filter(x=>x.message.includes('variable-name')).length,1);
});
test('character and cone missing relationships block use before sheet and combat calculations',()=>{
 const data=fixture();
 delete data.character_promotions['8002'];
 delete data.character_skills.s1;
 delete data.light_cone_ranks['21001'];
 const result=validateGameData(data);
 assert.equal(result.safeToUse,false);
 assert.ok(result.errors.some(e=>e.index==='character_promotions'));
 assert.ok(result.errors.some(e=>e.index==='character_skills'));
 assert.ok(result.errors.some(e=>e.index==='light_cone_ranks'));
});
test('invalid source structure rejects missing indexes without throwing',()=>{
 const bad=fixture();
 delete bad.character_ranks;
 assert.equal(validateGameData(bad).safeToUse,false);
 assert.equal(validateGameData(null).safeToUse,false);
 assert.equal(REQUIRED_GAME_INDEXES.length,9);
});
test('in-game path and element labels map internal export names without mutating game IDs',()=>{
 assert.equal(gamePathLabel('Warrior'),'Destruction');
 assert.equal(gamePathLabel('Knight'),'Preservation');
 assert.equal(gamePathLabel('Shaman'),'Harmony');
 assert.equal(gamePathLabel('Memory'),'Remembrance');
 assert.equal(gamePathLabel('Elation'),'Elation');
 assert.equal(gameElementLabel('Thunder'),'Lightning');
 assert.equal(gameElementLabel('Imaginary'),'Imaginary');
});
test('unexpected new path or element produces a warning rather than inventing a conversion',()=>{
 const data=fixture();
 data.characters['8002'].path='Experimental';
 data.characters['8002'].element='UnknownElement';
 const result=validateGameData(data);
 assert.equal(result.safeToUse,true);
 assert.ok(result.warnings.some(w=>w.message.includes('Experimental')));
 assert.ok(result.warnings.some(w=>w.message.includes('UnknownElement')));
});
