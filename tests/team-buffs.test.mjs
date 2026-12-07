import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const adapterSource=readFileSync(new URL('../src/combatAdapter.ts',import.meta.url),'utf8');
const adapterJS=ts.transpileModule(adapterSource,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const adapterURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(adapterJS);
const source=readFileSync(new URL('../src/teamBuffs.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from ['"]\.\/combatAdapter['"]/, `from ${JSON.stringify(adapterURL)}`);
const {getTeamAbilities,calculateTeamEffects,resolveTeamMembers,readTeamAbilityState}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(compiled));
const data={
  characters:{'1217':{id:'1217',name:'Huohuo'},'1309':{id:'1309',name:'Robin'},'1502':{id:'1502',name:'Yao Guang'}},
  character_skills:{
    '121703':{id:'121703',name:'Tail',params:Array.from({length:15},(_,i)=>[.15,.24+.016*i,2])},
    '130904':{id:'130904',name:'Talent',params:Array.from({length:15},(_,i)=>[.05+.015*i,2])},
    '130903':{id:'130903',name:'Concerto',params:Array.from({length:15},(_,i)=>[.152+.0076*i,90,50+15*i,1,1,1])},
    '150202':{id:'150202',name:'Zone',params:Array.from({length:15},(_,i)=>[3,.10+.01*i,3])},
    '150203':{id:'150203',name:'RES PEN',params:Array.from({length:15},(_,i)=>[5,.10+.01*i,3,20])}
  }
};
test('team name matching uses private owned roster, never arbitrary entries',()=>{
  const members=resolveTeamMembers(['Huohuo',{name:'Robin'},'Unknown'],[{id:'a',name:'Huohuo'},{id:'b',name:'Robin'}]);
  assert.deepEqual(members.map(x=>x.id),['a','b']);
});
test('Huohuo ultimate uses selected skill level; missing level contributes nothing',()=>{
  const members=[{id:'h',name:'Huohuo'}];
  const empty=getTeamAbilities(members,data,[]);
  assert.equal(empty[0].level,0);
  const result=calculateTeamEffects({targetId:'target',abilities:[{...empty[0],level:10,enabled:true}],data,casterStats:{}});
  assert.ok(result.effects.length===1);
  assert.equal(Math.round(result.effects[0].value*10)/10,38.4);
  const missing=calculateTeamEffects({targetId:'target',abilities:[{...empty[0],enabled:true}],data,casterStats:{}});
  assert.equal(missing.effects.length,0);
  assert.equal(missing.warnings.length,1);
});
test('Huohuo ultimate does not buff herself',()=>{
  const selected={...getTeamAbilities([{id:'h',name:'Huohuo'}],data,[])[0],enabled:true,level:10};
  assert.equal(calculateTeamEffects({targetId:'h',abilities:[selected],data,casterStats:{}}).effects.length,0);
});
test('Robin ultimate uses caster sheet ATK for flat attack bonus',()=>{
  const ability=getTeamAbilities([{id:'r',name:'Robin'}],data,[]).find(x=>x.skillId==='130903');
  const target={...ability,enabled:true,level:1};
  const res=calculateTeamEffects({targetId:'main',abilities:[target],data,casterStats:{r:{ATK:3000}}});
  assert.equal(res.effects[0].stat,'ATK');
  assert.equal(res.effects[0].value,506);
  assert.equal(calculateTeamEffects({targetId:'main',abilities:[target],data,casterStats:{}}).effects.length,0);
});
test('Yao Guang zone derives Elation from her calculated sheet; RES PEN separate',()=>{
  const abilities=getTeamAbilities([{id:'y',name:'Yao Guang'}],data,[]).map(x=>({...x,level:10,enabled:true}));
  const res=calculateTeamEffects({targetId:'main',abilities,data,casterStats:{y:{Elation:200}}});
  assert.equal(res.effects.find(x=>x.stat==='Elation')?.value,38);
  assert.equal(res.otherEffects.length,1);
});
test('recorded trace skill levels fill selector; saved choice overrides',()=>{
  const listed=getTeamAbilities([{id:'h',name:'Huohuo',trace_levels:{ultimate:10}}],data,[]);
  assert.equal(listed[0].level,10);
  const saved=getTeamAbilities([{id:'h',name:'Huohuo',trace_levels:{ultimate:10}}],data,[{...listed[0],level:6,enabled:true}]);
  assert.equal(saved[0].level,6);
  assert.equal(readTeamAbilityState([{casterId:'h',skillId:'121703',level:10,enabled:true}]).length,1);
});

test('stable form identity wins over names; ambiguous names do not resolve',()=>{
 const duplicate={...data,characters:{...data.characters,'9999':{id:'9999',name:'Robin'}}};
 assert.equal(getTeamAbilities([{id:'r',name:'Robin'}],duplicate,[]).length,0);
 assert.equal(getTeamAbilities([{id:'r',name:'Robin',gameCharacterId:'1309'}],duplicate,[]).length,2);
 assert.equal(getTeamAbilities([{id:'r',name:'Robin',gameCharacterId:'9999'}],duplicate,[]).length,0);
});

test('Robin Concerto affects Robin herself and duplicate activation does not stack',()=>{
 const ability=getTeamAbilities([{id:'r',name:'Robin'}],data,[]).find(x=>x.skillId==='130903');
 const active={...ability,enabled:true,level:1};
 const res=calculateTeamEffects({targetId:'r',abilities:[active,active],data,casterStats:{r:{ATK:3000}}});
 assert.equal(res.effects.length,1);
 assert.equal(res.effects[0].value,506);
 assert.ok(res.warnings.some(x=>x.includes('duplicate')));
});

test('Elation trace team buffs require unlocked ascension and composition, with explicit timed states',()=>{
 const defs={'1501103':[.08,.8],'1513102':[.8,2,25,1,.2],'1513103':[.48,.48,3,2,6],'1503102':[5,50,.5,1]};
 const fixture={...data,characters:{...data.characters,'1501':{id:'1501',name:'Sparxie',path:'Elation',skill_trees:['1501103']},'1513':{id:'1513',name:'Waveflair',path:'Elation',skill_trees:['1513102','1513103']},'1503':{id:'1503',name:'Pearl',path:'Elation',skill_trees:['1503102']}},character_skill_trees:Object.fromEntries(Object.entries(defs).map(([id,p])=>[id,{id,params:[p],levels:[{promotion:id.endsWith('103')?6:4}]}]))};
 const members=[{id:'s',name:'Sparxie',ascension:6,trace_levels:{'1501103':true}},{id:'w',name:'Waveflair',ascension:6,trace_levels:{'1513102':true,'1513103':true}},{id:'p',name:'Pearl',ascension:4,trace_levels:{'1503102':true}}];
 const abilities=getTeamAbilities(members,fixture,[],{punchline:12});
 const evaluate=(targetId,abilities)=>calculateTeamEffects({targetId,abilities,data:fixture,casterStats:{}}).effects;
 assert.equal(abilities.length,4);
 assert.equal(evaluate('s',abilities).find(x=>x.stat==='CRIT DMG').value,80);
 assert.equal(evaluate('s',abilities).find(x=>x.stat==='Elation').value,20);
 assert.equal(evaluate('w',abilities).find(x=>x.stat==='Elation').value,100);
 assert.equal(evaluate('s',abilities).some(x=>x.stat==='Effect RES'),false);
 const active=abilities.map(a=>({...a,enabled:true}));
 assert.equal(evaluate('s',active).find(x=>x.stat==='Effect RES').value,50);
 assert.equal(evaluate('s',active).filter(x=>x.stat==='CRIT DMG').reduce((n,x)=>n+x.value,0),128);
 assert.equal(getTeamAbilities([members[1]],fixture,[]).some(x=>x.skillId==='1513102'),false);
 assert.equal(getTeamAbilities([{...members[0],ascension:5}],fixture,[]).length,0);
 assert.equal(readTeamAbilityState([{casterId:'p',skillId:'1503102',level:1,enabled:true}]).length,1);
 assert.equal(evaluate('s',getTeamAbilities(members,fixture,[],{punchline:3})).find(x=>x.stat==='CRIT DMG').value,24);
});

test('Aha threshold buff, targeted Trailblazer ultimate and explicit technique outcome, and Woe vulnerability',()=>{
 const fixture={...data,characters:{...data.characters,'1511':{id:'1511',name:'Aeon Aha'},'8009':{id:'8009',name:'Trailblazer'}},character_skills:{...data.character_skills,'151104':{name:'Talent',params:[[1,40,1,0,20,8,1,8,.4,3,10]]},'800903':{name:'Ultimate',params:[[.5,3,.5,10,20,5]]},'800907':{name:'Technique',params:[[.3,.1,.2,.1,3]]},'150220':{name:'Let Thy Fortune Burst in Flames',params:[[1,1,.16,3,5,.2]]}}};
 const members=[{id:'a',name:'Aha'},{id:'t',name:'Trailblazer',gameCharacterId:'8009'},{id:'y',name:'Yao Guang'}];
 const choices=getTeamAbilities(members,fixture,[]).filter(a=>['151104','800903','800907','150220'].includes(a.skillId)).map(a=>({...a,level:1,enabled:true,targetUnitId:'a',variant:'hearty'}));
 const evalFor=id=>calculateTeamEffects({targetId:id,abilities:choices,data:fixture,casterStats:{}});
 assert.equal(evalFor('a').effects.filter(x=>x.stat==='CRIT DMG').reduce((s,x)=>s+x.value,0),90);
 assert.equal(evalFor('y').effects.filter(x=>x.stat==='CRIT DMG').reduce((s,x)=>s+x.value,0),40);
 assert.equal(evalFor('a').effects.find(x=>x.stat==='Elation').value,30);
 assert.equal(evalFor('a').damageEffects[0].value,16);
 assert.equal(evalFor('a').damageEffects[0].target,'enemy');
 const missing=calculateTeamEffects({targetId:'a',abilities:choices.map(a=>({...a,targetUnitId:undefined,variant:undefined})),data:fixture,casterStats:{}});assert.equal(missing.warnings.length,2);
});
