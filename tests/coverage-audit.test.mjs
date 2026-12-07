import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/coverageAudit.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {auditCatalogueCoverage}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const data={
  characters:{
    '1505':{id:'1505',name:'Evanescia',path:'Elation',skills:['s1','s2'],ranks:['e1','e2'],skill_trees:['t1']},
    '8001':{id:'8001',name:'{NICKNAME}',path:'Warrior',skills:['s3'],ranks:[],skill_trees:['t1']},
    '8002':{id:'8002',name:'{NICKNAME}',path:'Warrior',skills:['s4'],ranks:[],skill_trees:['missingTree']}
  },
  character_skills:{s1:{},s2:{},s3:{}},
  character_ranks:{e1:{},e2:{}},
  character_skill_trees:{t1:{}},
  light_cones:{a:{id:'a',name:'Cone A'},b:{id:'b',name:'Cone B'}},
  light_cone_ranks:{a:{params:[]}}
};
test('coverage audit treats duplicate Trailblazer placeholder names as separate IDs',()=>{
  const audit=auditCatalogueCoverage(data,{
    skillIds:new Set(['s1','s3']),eidolonIds:new Set(['e2']),conditionalConeIds:new Set(['a'])
  });
  assert.equal(audit.snapshotCharacters,3);
  assert.equal(audit.namedCharacters,1);
  assert.equal(audit.trailblazerVariants,2);
  assert.equal(audit.characters.filter(x=>x.placeholder).length,2);
  assert.deepEqual(new Set(audit.characters.map(x=>x.id)),new Set(['1505','8001','8002']));
});
test('mapped abilities and Eidolons are not conflated with fully validated complete kits',()=>{
  const audit=auditCatalogueCoverage(data,{
    skillIds:new Set(['s1','s3']),eidolonIds:new Set(['e2']),conditionalConeIds:new Set(['a'])
  });
  assert.equal(audit.skillReferences,4);
  assert.equal(audit.mappedSkillReferences,2);
  assert.equal(audit.eidolonReferences,2);
  assert.equal(audit.mappedEidolonReferences,1);
  assert.equal(audit.charactersWithMappedAbilities,2);
  assert.equal(audit.fullySimulatedCharacters,0);
  assert.equal(audit.conditionalConeEntries,1);
});
test('broken source references are counted separately from unimplemented mechanics',()=>{
  const audit=auditCatalogueCoverage(data,{skillIds:new Set(),eidolonIds:new Set(),conditionalConeIds:new Set()});
  assert.equal(audit.missingSkills,1);
  assert.equal(audit.missingEidolons,0);
  assert.equal(audit.missingTraces,1);
  assert.equal(audit.missingConeRanks,1);
  assert.equal(audit.mappedSkillReferences,0);
});

test('conditional set coverage counts only source IDs present in catalogue',()=>{
 const result=auditCatalogueCoverage({...data,relic_sets:{'113':{id:'113'},'314':{id:'314'}}},{skillIds:new Set(),eidolonIds:new Set(),conditionalConeIds:new Set(),conditionalSetIds:new Set(['113','318'])});
 assert.equal(result.relicSets,2);
 assert.equal(result.conditionalSetEntries,1);
 assert.deepEqual(result.unresolvedConditionalSetIds,['318']);
});