/**
 * Elation is a distinct damage family, not ordinary ATK% or DMG Bonus.
 * V1 supports the published Lv80 (7535.1070) level base and visible
 * Punchline/Certified Banger, Elation, CRIT, enemy DEF/RES, vulnerability,
 * and Broken state. It does not model Aha turn scheduling, custom
 * Merrymake stacks, character-only modifier groups or Elation true damage.
 */
import type {DamageScenario,DamageStat,DamageEffect} from './damagePreview';
export const ELATION_LEVEL_BASE:Readonly<Record<number,number>>={80:7535.1070};
export type ElationSettings={
  points:number;
  merrymakeBonus:number;
  coefficient:number;
  usingBanger:boolean;
  additionalElation:number;
};
export type ElationResult={
  nonCrit:number;crit:number;average:number;
  components:{name:string;value:number}[];
};
const clamp=(n:number,low:number,high:number)=>Math.min(high,Math.max(low,n));
const round=(n:number)=>Math.round(n*10000)/10000;
export function punchlineMultiplier(points:number):number|null{
  if(!Number.isFinite(points)||points<0)return null;
  return 1+points*5/(points+240);
}
export function calculateElationDamage(input:{
  stats:DamageStat[];enemy:DamageScenario;settings:ElationSettings;
  effects?:DamageEffect[];
}):ElationResult|null{
  const {stats,enemy,settings}=input;
  const baseLevel=ELATION_LEVEL_BASE[enemy.attackerLevel];
  if(!Number.isInteger(enemy.attackerLevel)||!baseLevel||!Number.isInteger(enemy.enemyLevel)||enemy.enemyLevel<1||
    typeof enemy.broken!=='boolean'||input.effects?.some(e=>!Number.isFinite(e.value))||![
    enemy.enemyLevel,enemy.enemyRes,enemy.defReduction,enemy.defIgnore,enemy.resPen,
    enemy.vulnerability,settings.points,settings.merrymakeBonus,
    settings.coefficient,settings.additionalElation
  ].every(Number.isFinite)||settings.coefficient<0||settings.points<0)return null;
  const extra=(kind:string)=>(input.effects||[]).filter(e=>e.kind===kind&&Number.isFinite(e.value)).reduce((n,e)=>n+e.value,0);
  for(const stat of ['Elation','CRIT Rate','CRIT DMG']){
    const values=stats.filter(s=>s.stat===stat);
    if(values.length>1||values.some(s=>!Number.isFinite(s.value)))return null;
  }
  const statsVal=(name:string)=>stats.find(s=>s.stat===name)?.value??0;
  const elation=Math.max(0,1+(statsVal('Elation')+settings.additionalElation)/100);
  const punchline=punchlineMultiplier(settings.points);
  if(punchline===null)return null;
  const merrymake=Math.max(0,1+settings.merrymakeBonus/100);
  const levelA=enemy.attackerLevel+20,levelE=enemy.enemyLevel+20;
  const def=levelA/(levelA+levelE*Math.max(0,1-(enemy.defReduction+enemy.defIgnore+extra('defReduction')+extra('defIgnore'))/100));
  const res=1-clamp((enemy.enemyRes-enemy.resPen-extra('resPen'))/100,-1,.9);
  const vuln=Math.max(0,1+(enemy.vulnerability+extra('vulnerability'))/100);
  const toughness=enemy.broken?1:.9;
  const raw=baseLevel*settings.coefficient/100*elation*punchline*merrymake*def*res*vuln*toughness;
  const rate=clamp(statsVal('CRIT Rate')/100,0,1);
  const critDamage=Math.max(0,statsVal('CRIT DMG')/100);
  const nonCrit=round(raw),crit=round(raw*(1+critDamage)),average=round(raw*(1+rate*critDamage));
  if(![nonCrit,crit,average].every(Number.isFinite))return null;
  return {
    nonCrit,crit,average,
    components:[
      {name:'Lv80 Elation base',value:baseLevel},
      {name:'Skill coefficient',value:settings.coefficient/100},
      {name:'Elation multiplier',value:round(elation)},
      {name:settings.usingBanger?'Certified Banger multiplier':'Punchline multiplier',value:round(punchline)},
      {name:'Merrymake multiplier (manual)',value:round(merrymake)},
      {name:'DEF multiplier',value:round(def)},
      {name:'RES multiplier',value:round(res)},
      {name:'Vulnerability multiplier',value:round(vuln)},
      {name:'Toughness multiplier',value:toughness}
    ]
  };
}
