/**
 * Explicit, audited single-hit profiles from pinned character skill data.
 * Each parameter index refers to ONE hit on ONE target. Extra targets,
 * additional attacks, Elation mechanics and turn rotations are not simulated.
 */
import type {GameData} from './hsrStats';
export type HitProfile={
  id:string;characterId:string;skillId:string;paramIndex:number;
  label:string;scalingStat:'ATK'|'HP'|'DEF';
  element:'Physical'|'Fire'|'Ice'|'Lightning'|'Wind'|'Quantum'|'Imaginary';
};
export const HIT_PROFILES:ReadonlyArray<Readonly<HitProfile>>=[
  {id:'150502:primary',characterId:'1505',skillId:'150502',paramIndex:1,
    label:'Evanescia Skill · primary target',scalingStat:'ATK',element:'Physical'},
  {id:'150502:adjacent',characterId:'1505',skillId:'150502',paramIndex:2,
    label:'Evanescia Skill · one adjacent target',scalingStat:'ATK',element:'Physical'},
  {id:'121701:primary',characterId:'1217',skillId:'121701',paramIndex:0,
    label:'Huohuo Basic · primary target',scalingStat:'HP',element:'Wind'},
  {id:'150201:primary',characterId:'1502',skillId:'150201',paramIndex:0,
    label:'Yao Guang Basic · primary target',scalingStat:'ATK',element:'Physical'},
  {id:'150201:adjacent',characterId:'1502',skillId:'150201',paramIndex:1,
    label:'Yao Guang Basic · one adjacent target',scalingStat:'ATK',element:'Physical'}
];
export type ResolvedHit={profile:HitProfile;level:number;multiplier:number};
export function resolveHitProfile(profileId:string,characterId:string,skills:GameData['character_skills'],traceLevels:unknown):ResolvedHit|null{
  const profile=HIT_PROFILES.find(p=>p.id===profileId&&p.characterId===characterId);
  if(!profile||!traceLevels||typeof traceLevels!=='object'||Array.isArray(traceLevels))return null;
  const raw=(traceLevels as Record<string,unknown>)[profile.skillId];
  const level=Number(raw);
  if(!Number.isInteger(level)||level<1)return null;
  const coefficient=skills[profile.skillId]?.params?.[level-1]?.[profile.paramIndex];
  if(typeof coefficient!=='number'||!Number.isFinite(coefficient)||coefficient<0)return null;
  return {profile,level,multiplier:Math.round(coefficient*10000)/100};
}
