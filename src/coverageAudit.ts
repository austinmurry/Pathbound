/**
 * Phase 6: measured catalogue/reference coverage, NOT combat completion.
 *
 * Every number is derived from the currently loaded game-data snapshot and
 * the set of explicitly mapped skill / Eidolon IDs. Partial support is never
 * labelled a fully-modelled character.
 */
import type {GameData} from './hsrStats';

export type CoverageRegistry={
  skillIds:ReadonlySet<string>;
  eidolonIds:ReadonlySet<string>;
  conditionalConeIds:ReadonlySet<string>;
  conditionalSetIds?:ReadonlySet<string>;
};
export type CharacterCoverage={
  id:string;name:string;path:string;
  placeholder:boolean;
  referencedSkills:number;mappedSkills:number;
  referencedEidolons:number;mappedEidolons:number;
  missingSkills:number;missingEidolons:number;missingTraces:number;
};
export type CatalogueCoverage={
  snapshotCharacters:number;namedCharacters:number;trailblazerVariants:number;
  lightCones:number;
  relicSets:number;conditionalSetEntries:number;unresolvedConditionalSetIds:string[];
  skillReferences:number;mappedSkillReferences:number;
  eidolonReferences:number;mappedEidolonReferences:number;
  traceReferences:number;conditionalConeEntries:number;
  missingSkills:number;missingEidolons:number;missingTraces:number;missingConeRanks:number;
  charactersWithMappedAbilities:number;
  fullySimulatedCharacters:number;
  characters:CharacterCoverage[];
};
export function auditCatalogueCoverage(data:GameData,registry:CoverageRegistry):CatalogueCoverage{
  const characters=Object.values(data.characters).map(c=>{
    const skills=c.skills||[],ranks=c.ranks||[],traces=c.skill_trees||[];
    return {
      id:c.id,name:c.name,path:c.path||'',placeholder:/\{[^}]+\}/.test(c.name),
      referencedSkills:skills.length,
      mappedSkills:skills.filter(id=>registry.skillIds.has(id)).length,
      referencedEidolons:ranks.length,
      mappedEidolons:ranks.filter(id=>registry.eidolonIds.has(id)).length,
      missingSkills:skills.filter(id=>!data.character_skills[id]).length,
      missingEidolons:ranks.filter(id=>!data.character_ranks[id]).length,
      missingTraces:traces.filter(id=>!data.character_skill_trees[id]).length
    };
  }).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
  const cones=Object.values(data.light_cones);
  const sets=data.relic_sets||{};
  const conditionalIds=registry.conditionalSetIds??new Set<string>();
  return {
    relicSets:Object.keys(sets).length,conditionalSetEntries:Object.keys(sets).filter(id=>conditionalIds.has(id)).length,
    unresolvedConditionalSetIds:[...conditionalIds].filter(id=>!sets[id]),
    snapshotCharacters:characters.length,
    namedCharacters:characters.filter(c=>!c.placeholder).length,
    trailblazerVariants:characters.filter(c=>c.placeholder).length,
    lightCones:cones.length,
    skillReferences:characters.reduce((n,c)=>n+c.referencedSkills,0),
    mappedSkillReferences:characters.reduce((n,c)=>n+c.mappedSkills,0),
    eidolonReferences:characters.reduce((n,c)=>n+c.referencedEidolons,0),
    mappedEidolonReferences:characters.reduce((n,c)=>n+c.mappedEidolons,0),
    traceReferences:Object.values(data.characters).reduce((n,c)=>n+(c.skill_trees||[]).length,0),
    conditionalConeEntries:cones.filter(c=>registry.conditionalConeIds.has(c.id)).length,
    missingSkills:characters.reduce((n,c)=>n+c.missingSkills,0),
    missingEidolons:characters.reduce((n,c)=>n+c.missingEidolons,0),
    missingTraces:characters.reduce((n,c)=>n+c.missingTraces,0),
    missingConeRanks:cones.filter(c=>!data.light_cone_ranks[c.id]).length,
    charactersWithMappedAbilities:characters.filter(c=>c.mappedSkills>0).length,
    // No character has passed complete-kit + E0-E6 + equipment + team combat
    // numerical validation. This must change only after a separate full audit.
    fullySimulatedCharacters:0,
    characters
  };
}
