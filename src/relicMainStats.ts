// HSR fixed 5-star relic main stat progressions.
// Internal game coefficients are kept at full precision; game-facing values
// truncate to the shown precision. Sources: HSR Wiki Relic/Stats main-stat
// progressions, cross-checked against Prydwen's +0/+15 tables.
// No unsupported rarity values are guessed.
import { normalizeStat, PERCENT_STATS } from './relicRules';

type ValueRule = { start:number; increment:number };
const FIVE_STAR: Record<string,ValueRule> = {
  'HP':{start:112.896,increment:39.5136},
  'ATK':{start:56.448,increment:19.7568},
  'HP%':{start:6.912,increment:2.4192},
  'ATK%':{start:6.912,increment:2.4192},
  'DEF%':{start:8.64,increment:3.024},
  'SPD':{start:4.032,increment:1.4},
  'CRIT Rate':{start:5.184,increment:1.8144},
  'CRIT DMG':{start:10.368,increment:3.6288},
  'Effect Hit Rate':{start:6.912,increment:2.4192},
  'Outgoing Healing Boost':{start:5.5296,increment:1.93536},
  'Break Effect':{start:10.368,increment:3.6288},
  'Energy Regeneration Rate':{start:3.1104,increment:1.0886},
  'Physical DMG':{start:6.2208,increment:2.17728},
  'Fire DMG':{start:6.2208,increment:2.17728},
  'Ice DMG':{start:6.2208,increment:2.17728},
  'Lightning DMG':{start:6.2208,increment:2.17728},
  'Wind DMG':{start:6.2208,increment:2.17728},
  'Quantum DMG':{start:6.2208,increment:2.17728},
  'Imaginary DMG':{start:6.2208,increment:2.17728}
};
export function mainStatValue(rarity:number,level:number,stat:string):number|null {
  if(rarity!==5||!Number.isInteger(level)||level<0||level>15)return null;
  const rule=FIVE_STAR[normalizeStat(stat)];
  if(!rule)return null;
  const raw=rule.start+rule.increment*level;
  // The in-game relic UI truncates displayed values to integer or one
  // decimal. The current DB stores displayed values (not hidden precision).
  const scale=PERCENT_STATS.has(normalizeStat(stat))?10:1;
  return Math.floor((raw+1e-7)*scale)/scale;
}
export function mainStatText(rarity:number,level:number,stat:string):string {
  const v=mainStatValue(rarity,level,stat);
  if(v===null)return 'Unavailable for this rarity/level';
  return v.toLocaleString('en-US',{minimumFractionDigits:PERCENT_STATS.has(normalizeStat(stat))?1:0,maximumFractionDigits:PERCENT_STATS.has(normalizeStat(stat))?1:0})+
    (PERCENT_STATS.has(normalizeStat(stat))?'%':'');
}
