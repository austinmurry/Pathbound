# Phase 6C — Shared combat adapter (initial implementation)
The existing scenario previews now share a typed evaluator for conditional equipment and five previously supported team abilities. No new character kit is claimed as fully modelled.

- Typed provenance (source kind/ID, character/form, ability and rank), activation event, recipient, stat or damage channel, coefficient, capped stack and source-stat conversion.
- Explicit verified/unsupported/invalid/inactive outcomes; invalid values are excluded instead of inventing a coefficient.
- Deterministic order, per-caster/per-target active state, stack cap, refresh policy, source/recipient turn clocks, snapshot/dynamic sampling. The lifecycle helpers are tested in isolation; existing Build Studio is still a manually configured scenario, not an automatic turn replay.
- Team ability selection prefers persisted game IDs and rejects ambiguous display-name matches. Old records with unique names still work.
- Existing equipment scenario conditions and team buff APIs are retained. Static sheet effects, direct-hit calculators, special action sequences and damage simulations remain separate; their migration and full-roster rule authoring are subsequent work. Legacy relic rules still identify sets by name; stable set-ID migration remains outstanding.
- No Supabase schema or private saved data changes. No Fribbels source copied. Numerical fixtures cover existing supported formulas and adapter mechanics, not independent full-roster parity.

Next: verify CI and production build, then extend typed input/output integration to character actions, damage routing and coverage diagnostics. Phase 6C is in progress until those integrations and reference fixtures are verified.

## Action and damage routing integration
The nine existing action templates emit ordered typed packets with stable character/form, skill and level provenance and explicit inspected/adjacent targeting. The shared adapter validates packet coefficients, hit counts, scaling, damage family, and target. It routes damage modifiers by family, follow-up eligibility and explicit enemy identity; unspecified enemy debuffs default to the inspected enemy only. Detonations of already-mitigated ticks bypass new modifiers; ordinary damage bonus does not apply to Elation. Missing source counts and caps are not replaced by guessed defaults. Existing scenario calculators continue to handle their own numerical formulas. Regression fixtures cover the existing direct, follow-up, DoT, detonation, Elation and multi-hit routes. These are local regression fixtures, not independent Fribbels comparisons.

The lifecycle engine is still not an automatic action scheduler; hit groups assume identical modifiers and do not model intervening state changes. Adjacent targets reuse the inspected enemy's baseline DEF/RES and other manually entered scenario values; separate enemy sheets remain outstanding. No new character kits are advertised as complete.

## Stable relic IDs and visibility
The four existing conditional set definitions use pinned IDs 113, 117, 314, and 318, verified against the November 11 indexed relic_sets.json. Sheet stats and Build Studio scenario controls resolve unique legacy names to stable IDs before counting pieces; ambiguous or unknown names are excluded from set bonuses with diagnostics, without removing the relic's individual stats. Existing stored set_name records are preserved; durable persisted relic-set IDs and editor migration are not yet implemented. Calculation Coverage now reports set and adapter counts, and the sidebar displays the deployed commit and UTC build date. Invalid eligible equipment effects expose diagnostics. Full lifecycle scheduling and independent numerical validation remain open.
