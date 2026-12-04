# PATHBOUND Combat Effect Engine — implementation contract

## Why this exists

The HSR catalogue contains full descriptions, levels, coefficients, Light Cone ranks,
Eidolons, and traces. **Those records are not executable game mechanics.** No effect
can be considered simulated simply because its description exists in the catalogue.

PATHBOUND's combat preview now resolves supported conditional relic/Light Cone effects
through `src/effectRules.ts`, instead of embedding the equipment names and formulas
in conditional branches of `src/combatStats.ts`. The Build Studio controls are rendered
from the same rule registry, preventing unsupported equipment from accidentally exposing
an active condition.

## What a rule contains

- Identity and origin: `id`, `source`, `sourceId`
- Eligibility: equipment presence and minimum set pieces; Light Cone path compatibility
- Activation: explicit scenario `condition`; never infer triggers from prose
- Operation: fixed flat increase, capped stack-based increase, or a coefficient
  indexed at the actual Light Cone superimposition level
- `stat`, `scope` (`self`, `allies`, `target`), and an optional duration
- A source label shown in the applied-effects breakdown

This first version executes **only self-targeted stat bonuses**. `scope` metadata
prepares for target-specific mechanics, but does not magically enable them.

## Coverage and constraints

As of this implementation, the conditional equipment rules migrated to the interpreter:

- Longevous Disciple (4-piece capped CRIT Rate stacks)
- Pioneer Diver of Dead Waters (4-piece CRIT Rate trigger)
- Izumo Gensei and Takama Divine Realm (2-piece same-path condition)
- The Wondrous BananAmusement Park (2-piece summon condition)
- Only Silence Remains (S1–S5 when ≤2 enemies)
- Cruising in the Stellar Sea (low-target-HP CRIT and defeated-enemy ATK)

Static stat properties, existing verified support abilities, and one explicitly
verified permanent character Eidolon rule remain in their separate computation
layers; they have not been converted into full damage mechanics.

Not simulated by the interpreter: generic action/turn rotation, abilities with
variable combat state, damage instances, enemy debuffs and resistance, counters,
summons, stacking group priorities, snapshotting, or general Eidolon effects.
**The game data is not a substitute for these implementations.**

## Adding an effect

1. Confirm its exact semantics in HSR game data and/or verified in-game tests.
2. If it fits an existing operation, add a declarative rule to `COMBAT_RULES`.
3. Add a scenario condition in the input model, **or** use a generic encounter
   condition provider as that portion of the engine evolves.
4. Write a test for activation, deactivation, stacking, target and rank scaling.
5. If new mechanical semantics are required, extend the interpreter with a
   typed operation and test it before advertising coverage.
6. Set the coverage registry to `partial` / `modelled` only for tested mechanics.

## Test and deploy

The CI pipeline runs `npm test` before `npm run build`. New registry tests live
in `tests/effect-rules.test.mjs`, with end-to-end pure combat-calculator unit
tests in `tests/combat-stats.test.mjs`.

The game catalogue remains pinned to a specific data revision. Refreshing that
snapshot and achieving full Fribbels-equivalent mechanics are separate planned
milestones, not completed work.
