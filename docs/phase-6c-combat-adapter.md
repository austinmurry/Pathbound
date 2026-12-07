# Phase 6C — Shared combat adapter (initial implementation)
The existing scenario previews now share a typed evaluator for conditional equipment and five previously supported team abilities. No new character kit is claimed as fully modelled.

- Typed provenance (source kind/ID, character/form, ability and rank), activation event, recipient, stat or damage channel, coefficient, capped stack and source-stat conversion.
- Explicit verified/unsupported/invalid/inactive outcomes; invalid values are excluded instead of inventing a coefficient.
- Deterministic order, per-caster/per-target active state, stack cap, refresh policy, source/recipient turn clocks, snapshot/dynamic sampling. The lifecycle helpers are tested in isolation; existing Build Studio is still a manually configured scenario, not an automatic turn replay.
- Team ability selection prefers persisted game IDs and rejects ambiguous display-name matches. Old records with unique names still work.
- Existing equipment scenario conditions and team buff APIs are retained. Static sheet effects, direct-hit calculators, special action sequences and damage simulations remain separate; their migration and full-roster rule authoring are subsequent work. Legacy relic rules still identify sets by name; stable set-ID migration remains outstanding.
- No Supabase schema or private saved data changes. No Fribbels source copied. Numerical fixtures cover existing supported formulas and adapter mechanics, not independent full-roster parity.

Next: verify CI and production build, then extend typed input/output integration to character actions, damage routing and coverage diagnostics. Phase 6C is in progress until those integrations and reference fixtures are verified.
