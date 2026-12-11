/** Pure HP application over a completed ordered damage evaluation.
 * Expected HP is a deterministic projection, not a sampled battle outcome.
 * No implicit retargeting, new waves, healing or resource effects.
 */
import type {SequenceResult} from './mechanicSimulator';
import type {LootDamageGroup} from './combatAdapter';
export type EnemyHealth={maxHp:number;initialHp:number;hp:number};
export type DamageReceipt={id:string;batchId:string;rowIndex:number;attackerId:string;enemyId:string;kind:string;mode:'expected'|'explicit';damage:number;hpBefore:number;hpAfter:number;hpRemoved:number;overkill:number;defeated:boolean;derivedId?:string};
export type EnemyHealthLedger={enemies:Record<string,EnemyHealth>;batchIds:string[];receipts:DamageReceipt[]};
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
const validId=(id:string)=>typeof id==='string'&&id.trim().length>0&&id.length<=256&&!['__proto__','constructor','prototype'].includes(id);
const validNumber=(n:number)=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const close=(a:number,b:number)=>Math.abs(a-b)<=1e-6;
export function validateEnemyHealth(ledger:EnemyHealthLedger,enemyIds:readonly string[]):string[]{
 const ids=Object.keys(ledger.enemies);
 if(ids.length!==enemyIds.length||ids.some(id=>!validId(id)||!enemyIds.includes(id))||new Set(ledger.batchIds).size!==ledger.batchIds.length||ledger.batchIds.some(id=>!validId(id)))return ['Invalid enemy HP roster or damage batch history.'];
 const hp=new Map<string,number>();
 for(const id of ids){const e=ledger.enemies[id];if(![e.maxHp,e.initialHp,e.hp].every(validNumber)||e.maxHp<=0||e.initialHp>e.maxHp||e.hp>e.initialHp)return ['Invalid enemy HP: '+id];hp.set(id,e.initialHp);}
 const next=new Map<string,number>(),seen=new Set<string>(),derived=new Set<string>();
 let lastBatch=-1;
 for(const r of ledger.receipts){
  const batch=ledger.batchIds.indexOf(r.batchId),before=hp.get(r.enemyId),index=next.get(r.batchId)??0;
  if(batch<0||batch<lastBatch||r.rowIndex!==index||r.id!==JSON.stringify([r.batchId,index])||seen.has(r.id)||before===undefined||before<=0||!validId(r.attackerId)||!validNumber(r.damage)||!['expected','explicit'].includes(r.mode)||!close(r.hpBefore,before)||!close(r.hpAfter,Math.max(0,before-r.damage))||!close(r.hpRemoved,before-r.hpAfter)||!close(r.overkill,Math.max(0,r.damage-before))||r.defeated!==(r.hpAfter===0)||r.derivedId!==undefined&&(derived.has(r.derivedId)||r.kind!=='true'))return ['Invalid damage application receipt history.'];
  if(r.derivedId!==undefined)derived.add(r.derivedId);
  seen.add(r.id);next.set(r.batchId,index+1);lastBatch=batch;hp.set(r.enemyId,r.hpAfter);
 }
 if(ids.some(id=>!close(ledger.enemies[id].hp,hp.get(id)!)))return ['Enemy HP does not reconcile with damage receipts.'];
 return [];
}
export function applyEvaluatedDamage(input:{ledger:EnemyHealthLedger;batchId:string;damage:SequenceResult;lootGroups?:readonly LootDamageGroup[]}){
 const {ledger,batchId,damage}=input;
 const warnings=validateEnemyHealth(ledger,Object.keys(ledger.enemies));
 const reject=(message:string)=>({complete:false,ledger,receipts:[] as DamageReceipt[],warnings:[...warnings,message]});
 if(warnings.length||!validId(batchId)||ledger.batchIds.includes(batchId))return reject('Invalid or previously applied damage batch.');
 if(damage.diagnostics.length||damage.lootTallies?.some(t=>!t.complete)||damage.instantTallies?.some(t=>!t.complete))return reject('Incomplete damage evaluation.');
 const enemies=Object.fromEntries(Object.entries(ledger.enemies).map(([id,e])=>[id,{...e}]));
 const receipts:DamageReceipt[]=[],derived=new Set(ledger.receipts.flatMap(r=>r.derivedId===undefined?[]:[r.derivedId]));
 const events=new Map(damage.derivedDamageEvents?.map(e=>[e.id,e])??[]);
 if(events.size!==(damage.derivedDamageEvents?.length??0))return reject('Duplicate derived damage event.');
 for(const [rowIndex,row] of damage.rows.entries()){
  const amount=row.resolvedDamage??row.average;
  if(!row.enemyId||!own(enemies,row.enemyId)||!row.attackerId||!validId(row.attackerId)||row.count!==1||!validNumber(amount))return reject('Invalid allocated damage row.');
  const target=enemies[row.enemyId],before=target.hp;
  if(before<=0)return reject('Damage targets defeated enemy; explicit retargeting required: '+row.enemyId);
  let derivedId:string|undefined;
  if(row.kind==='true'){
   const scope=row.lootId?'loot':'instant',id=row.lootId??row.instantId;
   if(!id)return reject('Unscoped True DMG cannot be applied.');
   derivedId=JSON.stringify([scope,id,row.enemyId]);
   const event=events.get(derivedId);
   if(!event||derived.has(derivedId)||event.attackerId!==row.attackerId||event.enemyId!==row.enemyId||event.damage!==amount)return reject('Duplicate or mismatched derived damage event.');
   if(scope==='loot'){
    const snapshot=input.lootGroups?.find(g=>g.id===id)?.postHitHp;
    if(!snapshot||Object.entries(snapshot).some(([enemyId,value])=>!own(enemies,enemyId)||!close(enemies[enemyId].hp,value)))return reject('Sword HP snapshot does not match current projected HP.');
   }
   derived.add(derivedId);events.delete(derivedId);
  }
  const after=Math.max(0,before-amount);
  target.hp=after;
  receipts.push({id:JSON.stringify([batchId,rowIndex]),batchId,rowIndex,attackerId:row.attackerId,enemyId:row.enemyId,kind:row.kind,mode:row.resolvedDamage===undefined?'expected':'explicit',damage:amount,hpBefore:before,hpAfter:after,hpRemoved:before-after,overkill:Math.max(0,amount-before),defeated:after===0,...(derivedId?{derivedId}:{})});
 }
 if(events.size)return reject('Unmatched derived damage event.');
 return {complete:true,ledger:{enemies,batchIds:[...ledger.batchIds,batchId],receipts:[...ledger.receipts,...receipts]},receipts,warnings:[] as string[]};
}
