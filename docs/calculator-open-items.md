# PATHBOUND calculator open-items register

Owner-approved 2026-12-07. This is the centralized resolution checklist, not a claim of verified game behavior. Closing a foundation milestone never closes its outstanding items. Each item needs an explicit disposition, evidence and acceptance tests before closure; carry forward newly discovered limitations with an ID, owner milestone and acceptance criteria. Unverifiable effects must remain explicitly unsupported, never silently guessed.

## Elation resource integration backlog

| ID | Open limitation | Resolution milestone | Acceptance criteria |
|---|---|---|---|
| EL-R01 | Global Skill Point ledger | 6D.1D.6 | One shared balance across eligible actions and refunds; enforce cap and affordability, test multi-unit sequences and reject double spending. |
| EL-R02 | Sword reward damage | 6D.1D.6 | Sum actual mitigated Loot Box damage across targets; emit one True DMG reward to the explicitly resolved highest-HP enemy, with no second mitigation. Test heterogeneous enemies and unavailable target data. |
| EL-R03 | Buff and Banger timing/expiry | 6D.1D.6 / 6D.1E | Verify clock, boundary, refresh and duration against reliable evidence; test before/during/after and independent recipients. Unknown timing must be labeled provisional. |
| EL-R04 | Loot Box reward probabilities | 6D.1E | Find reliable evidence for each reward probability; validate distribution and expected values. If evidence unavailable, retain explicit outcome mode and document unsupported probability-weighted reward DPS. |
| EL-R05 | Godmode lifecycle | 6D.1D.6 | Bind entry, enhanced basic count, exit, MMR clearing and probability resets to actual action events; test eligibility, invalid actions and expiration. |
| EL-R06 | Failed automatic action rollback | 6D.1D.6 | Atomic or explicitly staged resource/action handling; rejected packets, missing profiles and action-budget truncation must not masquerade as complete execution. Test resource and effect consistency. |
| EL-R07 | Team simulation integration | 6D.1D.6 / 6I | Use actual owned team profiles and ranked action builder; expose replay and actionable diagnostics in Build Studio, then reorganize without losing existing scenarios or data. |
| EL-R08 | Remaining resource and secondary mechanics | 6D.1D.5–6 / 6D.1E | Audit Aha Instant/Ascended Path/Party Trick/Bliss, exact resource sampling, Fox regeneration, Waveflair retrigger and Pearl Repellency consumption; validate interactions or explicitly mark unavailable. |
| EL-R09 | Elation level scaling and conditional modifiers | 6D.1E | Independently verify level bases and supported modifier routing, including inherited profiles and dynamic conversions; no silent estimates for unsupported levels or effects. |

All entries above are **open** as of approval. Record closure commit, CI result and evidence here when resolved. Add new gaps from each mechanic-family audit using the same structure.

## 6D.1 exit gate
Before advancing to 6D.2, audit every released Elation playable form's E0 kit; resolve known E0 resource/team interactions or explicitly document verified evidence gaps; run independently derived damage and interaction regression tests; never silently produce a result for unsupported mechanics. Comprehensive Eidolon, Light Cone and relic coverage is assigned to 6E/6F/6G; final numerical regression to 6H. This gate does not claim those later phases are complete.

## General project rule
For every later mechanic family, maintain the same open-item register and acceptance criteria. A partial formula or a passing CI run alone is not proof of full kit parity.

## 6D.1E batch 1 evidence

See the [benchmark and references](phase-6d-elation.md). EL-R09 partially verified at Lv80. Lower levels remain unavailable. Check E0 trace conversions and inheritance per form. EL-R03 has staggered grant coverage with provisional turn boundaries. EL-R04 still requires explicit rewards because relative weights remain unverified. EL-R08 and the family exit review remain open.

## 6D.1E batch 2 evidence

Shared replay now handles Sparxie Ultimate rewards and Yao Guang Basic Punchline, trace refund and explicit finite Banger extension. Keep EL-R03 and EL-R09 open for automatic acquisition, extra Instant order, dynamic CRIT updates and fractional conversion evidence. Check Yao Guang’s own Zone and Ultimate controls in the browser. Next audit Pearl and Evanescia at E0.

## 6D.1E batch 3 evidence

Pearl healing and linked Archetype previews, paid Evanescia Skill rewards and Fox debuff lifetimes have local coverage. Keep EL-R03 and EL-R09 open for same-hit timing, inherited resource sampling, automatic charges and teammate Banger transfers. Check both enhanced Basic variants in Build Studio. Silver Wolf LV.999 and Waveflair are next.

## 6D.1E batch 4 evidence

Silver Wolf MMR thresholds and Waveflair action gains now have shared replay coverage. Keep EL-R04 and EL-R09 open for Loot weights and live SPD conversions. Validate teammate trace counters, exact timing and combined dispatch before family exit.

## 6D.1E batch 5 evidence

Shared replay covers Aha Basic and Skill Wishpower and both Trailblazers’ attack rewards. Review Emanator lifecycle, heal/shield triggers, next-Skill stacks, Banger sampling and Ultimate scheduling in the family exit audit. Check the Emanator selector in Build Studio.
