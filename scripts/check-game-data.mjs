#!/usr/bin/env node
/**
 * Phase 6B: non-mutating HSR game-data freshness + schema audit.
 * No automatic upgrades, no user account data, and no GitHub write access.
 *
 * Run: node scripts/check-game-data.mjs
 * GitHub Actions writes a Markdown report to GITHUB_STEP_SUMMARY, including
 * the source SHA and the exact deltas if a new indexed dataset is published.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';

const sourceFile=readFileSync(new URL('../src/hsrStats.ts',import.meta.url),'utf8');
const pinned=sourceFile.match(/GAME_DATA_VERSION='([a-f0-9]{40})'/)?.[1];
if(!pinned)throw new Error('Cannot parse pinned game data commit from src/hsrStats.ts');
const root='https://raw.githubusercontent.com/Mar-7th/StarRailRes/';
const indexes=[
  'characters','character_promotions','light_cones','light_cone_promotions',
  'relic_sets','character_skill_trees','light_cone_ranks','character_skills',
  'character_ranks'
];
const fetchJson=async url=>{
  const response=await fetch(url,{headers:{'User-Agent':'Pathbound-GameData-Audit','Accept':'application/vnd.github+json'}});
  if(!response.ok)throw new Error('Source request failed '+response.status+' '+url);
  return response.json();
};
const commit=async(name,ref)=>{
  const d=await fetchJson('https://api.github.com/repos/'+name+'/commits/'+ref);
  return {sha:d.sha,date:d.commit?.committer?.date||'',url:d.html_url};
};
const load=async sha=>{
  const records={};
  for(const name of indexes)records[name]=await fetchJson(root+sha+'/index_new/en/'+name+'.json');
  return records;
};
const inspect=(d)=>{
  const issues=[];
  const counts=Object.fromEntries(indexes.map(k=>[k,Object.keys(d[k]||{}).length]));
  for(const [id,char] of Object.entries(d.characters||{})){
    if(char.id!==id)issues.push('Character key mismatch '+id);
    if(!d.character_promotions[char.id]?.values?.length)issues.push('Missing character promotion '+id);
    for(const skill of char.skills||[])if(!d.character_skills[skill])issues.push('Missing skill '+skill+' for '+id);
    for(const rank of char.ranks||[])if(!d.character_ranks[rank])issues.push('Missing Eidolon '+rank+' for '+id);
    for(const trace of char.skill_trees||[])if(!d.character_skill_trees[trace])issues.push('Missing trace '+trace+' for '+id);
  }
  for(const [id,cone] of Object.entries(d.light_cones||{})){
    if(cone.id!==id)issues.push('Light Cone key mismatch '+id);
    if(!d.light_cone_promotions[id]?.values?.length)issues.push('Missing Light Cone promotion '+id);
    if(d.light_cone_ranks[id]?.params?.length!==5)issues.push('Invalid S1-S5 coefficients '+id);
  }
  return {counts,issues};
};
const differences=(a,b,key)=>{
  const idsA=new Set(Object.keys(a[key]||{})),idsB=new Set(Object.keys(b[key]||{}));
  return {
    added:[...idsB].filter(x=>!idsA.has(x)),
    removed:[...idsA].filter(x=>!idsB.has(x)),
    changed:[...idsB].filter(x=>idsA.has(x)&&JSON.stringify(a[key][x])!==JSON.stringify(b[key][x]))
  };
};
const main=async()=>{
  const [indexed,raw]=await Promise.all([
    commit('Mar-7th/StarRailRes','master'),
    commit('DimbreathBot/TurnBasedGameData','main')
  ]);
  const [rawAvatars,rawCones]=await Promise.all([
    fetchJson('https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/'+raw.sha+'/ExcelOutput/AvatarConfig.json'),
    fetchJson('https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/'+raw.sha+'/ExcelOutput/EquipmentConfig.json')
  ]);
  const old=await load(pinned),pinAudit=inspect(old);
  const updated=indexed.sha===pinned?old:await load(indexed.sha);
  const newAudit=inspect(updated);
  const diff=Object.fromEntries(['characters','light_cones','relic_sets'].map(k=>[k,differences(old,updated,k)]));
  const avatarIds=new Set(Object.values(rawAvatars).filter(x=>x.Release!==false).map(x=>String(x.AvatarID)));
  const coneIds=new Set(Object.values(rawCones).filter(x=>x.Release!==false).map(x=>String(x.EquipmentID)));
  const indexedCharacterIds=new Set(Object.keys(updated.characters));
  const indexedConeIds=new Set(Object.keys(updated.light_cones));
  const rawComparison={
    characterIdsInRawNotIndexed:[...avatarIds].filter(x=>!indexedCharacterIds.has(x)),
    characterIdsInIndexedNotRaw:[...indexedCharacterIds].filter(x=>!avatarIds.has(x)),
    coneIdsInRawNotIndexed:[...coneIds].filter(x=>!indexedConeIds.has(x)),
    coneIdsInIndexedNotRaw:[...indexedConeIds].filter(x=>!coneIds.has(x)),
    rawCharacters:avatarIds.size,rawCones:coneIds.size
  };
  const report={
    checkedAt:new Date().toISOString(),
    indexedSource:{repository:'Mar-7th/StarRailRes',pinned,latest:indexed.sha,lastCommit:indexed.date},
    upstreamRaw:{repository:'DimbreathBot/TurnBasedGameData',latest:raw.sha,lastCommit:raw.date,compatible:false},
    pinned:pinAudit,latestIndexed:newAudit,diff,rawComparison,
    upgradeCandidate:indexed.sha!==pinned&&newAudit.issues.length===0,
    notes:[
      'Raw release data is a different schema; compare IDs first. In the December 1 source, Saber, Archer, Rin Tohsaka and Gilgamesh appear only in the indexed source and must be retained.',
      'Manual review and pinned-version change are required; this audit never mutates Pathbound source or private data.',
      'The newest indexed data may include unreleased/placeholder characters; source entries are not automatically treated as playable.'
    ]
  };
  const date=report.checkedAt.slice(0,10);
  const lines=[
    '# PATHBOUND Phase 6B Game Data Audit — '+date,'',
    '| Source | Commit | Last published |','|---|---|---|',
    '| Pinned indexed data | `'+pinned.slice(0,12)+'` | see repository |',
    '| Latest indexed StarRailRes | `'+indexed.sha.slice(0,12)+'` | '+indexed.date+' |',
    '| Separate upstream raw data (incompatible schema) | `'+raw.sha.slice(0,12)+'` | '+raw.date+' |','',
    'Indexed source changed since pin: **'+(indexed.sha!==pinned?'YES — review required':'No')+'**.',
    'Pinned reference-integrity issues: **'+pinAudit.issues.length+'**.',
    'Latest indexed reference-integrity issues: **'+newAudit.issues.length+'**.','',
    '| Index | Pinned count | Latest indexed count |',
    '|---|---:|---:|',
    ...indexes.map(k=>'| '+k+' | '+pinAudit.counts[k]+' | '+newAudit.counts[k]+' |'),
    '', '## Character / equipment ID deltas','',
    ...Object.entries(diff).map(([k,v])=>'- '+k+': +'+v.added.length+' / -'+v.removed.length+' / changed '+v.changed.length+
      (v.added.length?' (new IDs: '+v.added.slice(0,20).join(', ')+')':'')),
    '', '## Raw release-data ID reconciliation','',
    '- Raw character IDs (Release != false): '+rawComparison.rawCharacters,
    '- Raw Light Cone IDs (Release != false): '+rawComparison.rawCones,
    '- Character IDs in newest raw source but not indexed: '+(rawComparison.characterIdsInRawNotIndexed.join(', ')||'none'),
    '- Character IDs in indexed but not raw source: '+(rawComparison.characterIdsInIndexedNotRaw.join(', ')||'none')+' (collaboration characters may exist only in the indexed source)',
    '- Light Cone IDs in newest raw source but not indexed: '+(rawComparison.coneIdsInRawNotIndexed.join(', ')||'none'),
    '- Light Cone IDs in indexed but not raw source: '+(rawComparison.coneIdsInIndexedNotRaw.join(', ')||'none'),
    '', '## Release policy','',
    ...report.notes.map(x=>'- '+x)
  ];
  if(pinAudit.issues.length)lines.push('', '## Pinned integrity failures',...pinAudit.issues.slice(0,40).map(x=>'- '+x));
  if(newAudit.issues.length)lines.push('', '## Latest indexed integrity failures',...newAudit.issues.slice(0,40).map(x=>'- '+x));
  mkdirSync('audit-results',{recursive:true});
  writeFileSync('audit-results/game-data-audit.json',JSON.stringify(report,null,2)+'\n');
  writeFileSync('audit-results/game-data-audit.md',lines.join('\n')+'\n');
  if(process.env.GITHUB_STEP_SUMMARY)writeFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n',{flag:'a'});
  process.stdout.write(lines.join('\n')+'\n');
  if(pinAudit.issues.length)process.exitCode=1;
};
main().catch(e=>{process.stderr.write('Game data audit failed: '+String(e)+'\n');process.exitCode=1});
