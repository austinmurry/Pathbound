# PATHBOUND open items
Baseline 2026-12-09. The authoritative detailed Elation acceptance criteria are in [calculator-open-items.md](../calculator-open-items.md); this index does not close or replace them.

| ID | Open work | Milestone |
|---|---|---|
| EL-R01 | Shared global SP balance, caps, affordability, refunds | 6D.1D.6 |
| EL-R02 | Sword reward from actual mitigated multi-target Loot damage, single True DMG to resolved highest-HP target | 6D.1D.6 |
| EL-R03 | Verify buff/Banger duration, refresh and expiry clocks | 6D.1D.6 / 6D.1E |
| EL-R04 | Loot reward distribution evidence; explicit outcome mode if unavailable | 6D.1E |
| EL-R05 | Godmode entry, enhanced Basic count, exit, MMR clear, chance reset | 6D.1D.6 |
| EL-R06 | Failed automatic action rollback and budget truncation consistency | 6D.1D.6 |
| EL-R07 | Owned team replay, ranked actions and actionable UI diagnostics | 6D.1D.6 / 6I |
| EL-R08 | Instant participants/tally, Ascended resources, Fox, Waveflair, Pearl and secondary mechanics | 6D.1D.5–6 / 6D.1E |
| EL-R09 | Independent Elation level scaling and modifier routing | 6D.1E |
| PR-01 | Full roster kits and forms, all rank/equipment effects, numerical coverage | 6D–6H |
| PR-02 | Automatic action scheduling, separate enemy profiles in real UI, actual rotation simulation and independent parity | 6D–6H / 6I |
| PR-03 | Private HTML migration completion and cross-device/offline/conflict handling verification | 4 / backend gates; audit required |
| PR-04 | Optional legacy set-ID backfill execution not verified | 6C follow-up; not a runtime prerequisite |
| PR-05 | Real optimizer, recommendations and final UI organization | 6I / 7 / 8 / 9 |
| PR-06 | Alternate saved loadouts | Deferred; no date approved |

## Immediate 6D.1D.5E gaps
Broaden participant tests; handle Pearl and regular Silver Wolf non-damage participation explicitly; verify enhanced Waveflair and Godmode variants, ordered mixed participants, staged completion effects/signals and rollback. Current implementation rejects unsupported participants rather than silently skipping. Automatic selection, no-owned-Aha teams, actual target allocation, Yao Woe/SW reset and timing remain open. 5F must accumulate actual eligible damage and emit correct True DMG, not user-entered substitute damage. Exact carryover/rounding and expiry assumptions remain provisional.

## Closure
Record evidence, regression cases, commit, CI outcome and remaining unsupported conditions. Never mark an item resolved merely because a foundation or CI run passes. PR items are consolidated tracking entries, not newly approved scope. See [6D log](../phase-6d-elation.md), [coverage](../phase-6-coverage-audit.md), [blueprint](../BUILD_STUDIO_BLUEPRINT.md).

## Second batch update (CI pending)
Regular SW MMR and enhanced Loot reset, inspected-target Yao Woe and staged completion signal/buff publication implemented; no closure of EL-R08. Pearl delayed next-attack effect/consumption, Evanescia Banger grant and Fox boundary, enemy allocation and timing remain open.


## Third batch (CI pending)
Pearl delayed charge and explicit consumption, Evanescia Banger/energy and Fox readiness implemented for bounded replay. EL-R08 remains open: exact Pearl refresh/sampling/eligibility, Fox scheduling relative to Instant, Sparxie Thrill/SP offset, full enemy allocation, automatic participant selection. EL-R06 pending requests explicitly incomplete. No closure until evidence/tests.


6D.1D.5F first batch: explicit allocation and per-ID tally implemented, CI pending. EL-R08/R09 remain open: actual crit outcomes vs expected damage, exact intra-Instant triggers, death/HP and scheduling, ordered share emission, complete UI and independent validation. Unallocated multi-enemy previews cannot emit scoped shares.


6D.1D.5F second batch: chronological result rows, per-hit identity checks and explicit crit outcomes added, CI pending. EL-R08/R09 remain open for HP/defeat, ordered combat-event dispatch (not merely rows), exact intra-Instant triggers, rounding, per-unit modifier coverage and independent parity.


5F final bounded audit: packet substitution, orphan hits, missing stats and enemy-specific routing regression added. CI pending. EL-R01/R02/R03/R05/R06/R07/R08/R09 remain open; EL-R04 probability evidence remains open. Caller must forward replay completeness. Actual combat-event dispatch/HP, secondary action timing, per-unit modifiers and independent runtime parity remain downstream. No item closed solely by CI.


6A first batch: shared SP optional ledger and prepaid Loot credits implemented, CI pending. EL-R01 remains open for ranked action cost/reward binding, Straight Fire, Thrill exact priority/cap, shared action timing and legacy mode separation. EL-R05/06 remain open for free enhanced Basic Loot triggers, paid credit provenance across sessions and atomic scheduling. No closure.


6A second batch: conventional action cost rules and explicit ranked Farming gifts implemented, CI pending. EL-R01 remains open for unsupported special/support actions, livestream lifecycle and exact Thrill priority/cap; EL-R06/R08 for Great Boon dispatch, credit timing, cross-replay credit provenance and full action side effects. Free enhanced Basic Loot remains 6B/6C.


6A final audit: paid credit receipts/chance persist in returned shared ledger and malformed histories rejected. CI pending. EL-R01/05/06 remain open for precise timing/expiry of credits, free enhanced Basic triggers, unsupported actions, exact Thrill priority/cap and unified scheduler. No account persistence implied.


6B first batch: ranked entry and matched Enhanced Basic completion implemented; EL-R05 remains open for free Loot opportunities, wave continuation, exact probability/credit timing, crowd control and action advance scheduling. CI pending.


6B second batch: free opportunity count, unique receipts, completion gate added. EL-R05/R06 remain open: exact free probability interaction and Banger eligibility, bounce interleaving and wave resume, legacy no-shared lifecycle, paid-credit timing. Sword actual damage 6C. CI pending.


6B third batch: explicit caller-supplied checkpoints and wave boundaries implemented, CI pending. EL-R05/R06/R08 remain open for exact game checkpoint positions, damage snapshot timing, free probability/Banger semantics, automatic HP/wave detection, once-per-turn buff extension and action scheduling. Legacy preview is not full combat. Sword actual tally 6C.


6C first batch: EL-R02 ranked Loot damage and Sword expected tally implemented for explicit roster/HP snapshots. CI pending. Free regression, explicit crit outcomes, exact HP sampling/ties, dynamic HP/defeat, scheduler event emission, independent parity remain open. Legacy manual preview remains isolated.


6C second batch adds explicit Loot crit outcomes and free/paid combined regression. EL-R02 remains open for actual HP evolution and target timing/ties; EL-R08 for intra-Instant Loot eligibility and scheduler dispatch (separate scopes only here), EL-R09 independent parity. CI pending.


6C final audit: structural provenance, MMR cap and overflow, explicit actor Merrymake, enemy totals and HP roster validation added. CI pending. EL-R02 remains open for dynamic HP/defeat and exact target sampling/ties; EL-R06/R08 for atomic damage/reward scheduling and intra-Instant triggers; EL-R09 independent numerical parity and automatic actor modifiers. No claim of full battle simulation.


6D first batch: explicit persistent queue and staged existing Fox follow-up resource effects implemented, CI pending. EL-R06 remains open for trigger-source dedup, full damage/effect/HP atomicity, original resource boundary rollback, exact timing and scheduler integration. Legacy mode remains preview.


6D second batch: Fox/Wave explicit queue execution and allocation added, CI pending. EL-R06/R08 still open for vulnerability timing, snapshot timing, game priority, attack-linked triggers, originating-event dedup and full transactionality. Legacy single-target dispatch remains preview.


6D third batch: explicit attack completion and paid Loot head matching implemented for supported ranked actions; EL-R01/R06/R08 remain open for all attack origins (Fox/staged Basic/raw spending), eligibility expiration, dynamic Yao Elation floor, exact trigger priority and target/HP/effect rollback, intra-Instant scheduling. CI pending.


6D fourth batch: inline Fox only with no unresolved chain, wave acknowledgement only, derived damage events are output records. EL-R06/R08 remain open for nested Loot/Boon/Pearl/Wave, actual turn/buff/HP application, exactly-once consumer, all attack origins and rollback audit. CI pending.


6D fifth audit: FIFO history, origin receipts, explicit expiration and staged Basic final-wave attack origin added. CI pending. EL-R01/R06/R08 remain open for mandatory identity across all raw events, Fox attack-linked triggers, historical wave targets, exact eligibility expiration, nested Instant scheduling, actual HP/turn/buff consumer and atomic rollback. Do not claim full scheduling parity.


6E first batch: EL-R07 unified owned-profile adapter added, not UI/account persistence integration. Existing Build Studio scenario profiles require baseline normalization to avoid double counting dynamic effects. EL-R06/R08 remain open for actual HP and turn scheduler, nested actions, effect/HP atomicity and full action coverage. No non-owned Aha. CI pending.


6E second batch: HP projection and receipt reconciliation added, CI pending. EL-R02/R06/R08 remain open for dynamic HP/retargeting/waves, automatic Sword snapshot, explicit ordinary hit outcomes, full turn and effect scheduling and all origin deduplication. Expected damage projection is not actual sampled combat.


6E third batch: automatic projected Sword snapshot and action group transactions added, CI pending. EL-R02/R06/R07/R08 remain open for exact game sampling, dynamic per-hit HP/retargeting, nested action coverage, static profile extraction and dynamic effect normalization, actual turn/wave scheduler. Static basis is caller assertion, not proof of clean profile.


6E fourth batch: universal participant execution added, CI pending. EL-R03/R07/R08 remain open for natural end Banger grants, live Punchline, natural AV/SPD and account acquisition passive, automatic selection, playable/universal timing parity. No fabricated character or finishing share.


6E fifth batch: tracked turn receipts and expiry added; wave acknowledgement extends finite recipient buffs/Banger once per tracked normal turn (provisional). EL-R03/R06/R08 remain open for actual extra-turn execution, AV/SPD, wave roster migration, action actor enforcement, source-clock duration semantics, exact game timing and automatic Aha grants. CI pending.


## Build Studio portrait cross-browser validation (2026-12-29)
Resolved by owner confirmation following successful deployment of e20c98a.

## Final 6E audit

Four-unit coverage now includes mixed Instant damage and resource-only participation, projected HP and late failure rollback. EL-R01/R05/R06/R08 remain open for the 6F shared-resource review. EL-R03/R04/R09 still require independent game evidence. EL-R07 still needs UI integration. Retain outstanding timing, scheduling and wave limitations from batch five.

## 6D.1D.6F resource audit

EL-R01/R05/R06 now have regression coverage for mixed payment, paid Loot expiration and replay, and cross-boundary budget exhaustion. Older transactions lack eligibility and expiry history. Keep historical uncertainty explicit. EL-R02 retains projected HP and target timing limits. EL-R03/R04/R08/R09 carry forward to 6D.1E for independent checks of duration, probability, interaction timing, bases and modifiers. EL-R07 still needs Build Studio integration. Automatic action scheduling, wave replacement and extra-turn execution remain open.

## 6D.1E batch 1 evidence

See the [benchmark and references](../phase-6d-elation.md). EL-R09 partially verified at Lv80. Lower levels remain unavailable. Check E0 trace conversions and inheritance per form. EL-R03 has staggered grant coverage with provisional turn boundaries. EL-R04 still requires explicit rewards because relative weights remain unverified. EL-R08 and the family exit review remain open.

## 6D.1E batch 2 evidence

Shared replay now handles Sparxie Ultimate rewards and Yao Guang Basic Punchline, trace refund and explicit finite Banger extension. Keep EL-R03 and EL-R09 open for automatic acquisition, extra Instant order, dynamic CRIT updates and fractional conversion evidence. Check Yao Guang’s own Zone and Ultimate controls in the browser. Next audit Pearl and Evanescia at E0.

## 6D.1E batch 3 evidence

Pearl healing and linked Archetype previews, paid Evanescia Skill rewards and Fox debuff lifetimes have local coverage. Keep EL-R03 and EL-R09 open for same-hit timing, inherited resource sampling, automatic charges and teammate Banger transfers. Check both enhanced Basic variants in Build Studio. Silver Wolf LV.999 and Waveflair are next.

## 6D.1E batch 4 evidence

Silver Wolf MMR thresholds and Waveflair action gains now have shared replay coverage. Keep EL-R04 and EL-R09 open for Loot weights and live SPD conversions. Validate teammate trace counters, exact timing and combined dispatch before family exit.

## 6D.1E batch 5 evidence

Shared replay covers Aha Basic and Skill Wishpower and both Trailblazers’ attack rewards. Review Emanator lifecycle, heal/shield triggers, next-Skill stacks, Banger sampling and Ultimate scheduling in the family exit audit. Check the Emanator selector in Build Studio.
