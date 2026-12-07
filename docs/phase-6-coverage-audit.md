# PATHBOUND Phase 6 — Full-Roster Calculation Coverage
## 6A feasibility audit and implementation decisions (2026-12-06)

This is the **current implementation baseline**, not a claim of full game support.

### Sources inspected

- PATHBOUND's `src/hsrStats.ts`, `src/hsrEffects.ts`, `src/effectRules.ts`,
  `src/mechanicSequences.ts`, `src/teamBuffs.ts`, `src/hsrCoverage.ts`,
  and app navigation.
- `fribbels/hsr-optimizer`'s current `src/lib/conditionals/character`,
  `src/lib/conditionals/lightcone`, `src/lib/optimization/calculateStats.ts`,
  `src/lib/optimization/engine/damage/damageCalculator.ts`, and
  `src/lib/optimization/rotation`.
- `fribbels/hsr-optimizer/LICENSE.md` (MIT, copyright Fribbels 2024).
- `Mar-7th/StarRailRes` game data and repository metadata (AGPL-3.0).
- `GAME_DATA_VERSION` pinned to
  `03907e798b46f9eb109a1f882055cdf49ce3d374`
  (upstream last commit seen 2026-11-11).

### Important catalogue clarification

The pinned dataset contains **99 character entries**, of which **10** are
Trailblazer form/gender IDs whose display name is the same `{NICKNAME}`
placeholder, leaving **89 named character entries**. It also contains
**172 Light Cones**. These are counts of the pinned data, **not** a guarantee
that every playable character released after November 11 is present.
Do not deduplicate the ten Trailblazer records by display name; preserve
each original character ID.

### Audit findings

**Feasible re-use**: Fribbels defines explicit conditional character and
Light Cone effect controllers, hit definitions, tagged damage categories,
action/rotation metadata, stat transformation, and CPU/GPU calculations.
Its MIT license permits adaptation provided the copyright and license
notice accompany copied/substantial portions.

**Not a plug-and-play library**: Fribbels' individual character files import
its i18next translations, scoring modules, global typed optimizer context,
GPU WGSL injection, conditionals registry, Light Cone controllers, and
rotation definitions. Its current package targets Node >=26 and Vite 8,
whereas PATHBOUND's existing deployment runs in its own environment.
Importing a few files directly into Build Studio would create broken,
unmaintainable dependencies. Replacing PATHBOUND with a Fribbels fork
would also throw away Supabase account ownership, authentication, and
existing persisted data.

**Critical source revision issue**: Fribbels' character folder includes
separate historical or variant definitions (e.g. Kafka and KafkaB1), so
not all conditionals listed represent the currently applicable active kit.
We must map game IDs, version, form and variant deliberately.

**Data-source license boundary**: StarRailRes' repository metadata reports
AGPL-3.0. PATHBOUND currently fetches version-pinned public JSON at
runtime; this phase does **not** copy its source code into the app.
Future redistribution, bundling, or transformation of licensed assets
requires reviewing that source's terms and attribution.

### Architecture decision

Retain PATHBOUND's React/Supabase UI and owned-data schema.
Build a **small internal typed combat adapter** that transforms
`character ID + Light Cone ID + relics + traces + Eidolons + team + enemy`
to shared stat/effect/hit inputs. Adapt verified Fribbels *algorithms* in
bounded modules where economically useful, preserving required MIT notices
for copied implementations. Do not import its UI, GPU infrastructure,
translation system, or data storage wholesale.

No Fribbels source code was copied during this audit.

### Phase 6 milestones and release gates

- [x] **6A. Source & feasibility audit**: architecture, source licenses,
      integration boundary and current accuracy gaps documented.
- [x] **6B. Source reconciliation & safe update process**:
      distinguish ten Trailblazer IDs; stable game ID lookup; measured coverage
      matrix; verify all nine indexed source files; compare the November 11
      snapshot against the December 1 raw release ID sets; retain four
      indexed-only Fate collaboration units; add weekly read-only source audits.
      See [6B reconciliation findings](phase-6b-source-reconciliation.md).
      Catalogue data remains pinned until a new compatible revision is validated.
- [x] **6C. Shared effect representation & adapter**:
      preserve source IDs, stat types, target, activation, duration,
      stacks, snapshot/refresh behavior, action ordering, and form;
      support data-driven stat transformations and explicit unsupported rules.
- [ ] **6D. Character kit coverage**: Basic/Skill/Ultimate/Talent,
      major traces, summons and special abilities for *every* supported ID.
- [ ] **6E. E1–E6**: each rank's effect, including ability rank changes,
      tested against unmodified E0 kit for each character.
- [ ] **6F. Light Cones S1–S5**: all 172 in pinned snapshot, plus new
      releases and off-Path disqualification.
- [ ] **6G. Relic and planar sets**: 2/4 piece status and full conditions.
- [ ] **6H. Numerical regression**: character/equipment interaction
      fixtures, game-value comparisons, and no silent zeroes.

### Definition of done

**Full roster supported** means every currently released playable
character/form has a uniquely identified data entry, the kit and every E0–E6
effect are explicitly classified as numerically tested or clearly unavailable,
and known equipment synergies are numerically validated.

An ability is **mapped** if PATHBOUND has at least one explicit formula for
it. An ability or character is **fully modelled** only once all relevant
mechanics and interactions pass end-to-end tests. These are intentionally
different metrics. The Coverage tab is an audit, not a DPS leaderboard.

### Retired surfaces (without deleting persisted user data)

- The **Combat Lab** navigation entry was an empty placeholder;
  actual combat previews are within Build Studio.
- **Suggested Builds** is a required and retained permanent navigation destination, distinct from **My Builds** and **Build Studio**. Its account-aware recommendation engine remains in development for Phase 8. The earlier decision to hide it was reversed at the user's direction.
- The in-Studio **Optimizer / Relic comparisons** expandable placeholder
  did not rank any relics; it is hidden until the real optimizer exists.
- Old Phase 3/4 placeholder banner/footer text has been replaced.

No Supabase tables, user files, saved teams, builds, roadmaps, relics, or
account records are deleted by this cleanup.

### Next engineering step

Implement Phase 6C in the internal adapter, along with per-character
reference fixtures cross-checked against Fribbels and the latest game data.
Then fill the 6D–6G effect registry by mechanic families, not arbitrary
character order. Keep CI release-gated by strict numerical tests.

## 6D kickoff
6C architecture accepted after successful workflow 47732846681 (ed7f66b); full runtime parity and kit event generation remain downstream gates. Phase 6D starts with Elation (Evanescia, Yao Guang, Aeon Aha first), then DoT, follow-up/summons, Break, direct damage, supports, sustain, and remaining forms. Groupings overlap. No full kit declared verified merely from partial actions.

## User-approved UI roadmap (2026-12-06)
After the calculator additions and numerical validation, add **Phase 6I — Build Studio and Calculator Reorganization**. Organize the existing integrated studio into Equipment, Progression, Combat Stats, Damage Calculator and Team Simulation sub-tabs (working names); retain the selected game account, character and saved scenario across tabs. Surface existing calculation controls and diagnostics through a guided workflow, with advanced controls progressively disclosed. Do not imply unsupported simulation features are operational. Preserve persisted builds, inventory and teams.

After Phase 7 optimizer and Phase 8 Suggested Builds, add **Phase 9 — Complete UI/UX Overhaul**. Beginner-friendly defaults, clear next actions, visual character/relic selection, understandable comparison and recommendation explanations, consistent responsive design, accessibility, useful empty/error/loading states, and reduced scrolling. Preserve multi-account isolation, cloud sync, existing features and data. Take inspiration from Prydwen's visual clarity and Fribbels' functional depth without requiring their technical expertise. Include desktop/tablet/mobile usability and task-based acceptance tests. This is a roadmap decision, not implementation of the redesign. No database change.

## Approved UI implementation strategy (2026-12-07)
Owner approved deferring the full cosmetic redesign until Phase 9 while fixing functional usability blockers now. Current work must prioritize consistent catalogue/owned-record selectors, automatic field population, removing unnecessary raw JSON entry, valid selections, clear instructions and actionable errors. Avoid reworking visual styling repeatedly during calculator development. Phase 6I remains the calculator/Build Studio organization milestone after 6H; Phase 9 follows the optimizer and Suggested Builds implementation.

**Phase 9 mockup-first approval gate:** before coding the full redesign, prepare representative visual mockups for owner review and explicit approval. Cover navigation, visual theme/colors, typography, character and equipment cards, team editor, inventory, Build Studio/calculator, optimizer, recommendations, roadmap and account overview, including desktop/tablet/mobile layouts. Iterate on the mockups with the owner before choosing the design system and implementing it. The approved concept is a polished HSR companion app, not generic database forms: illustrated roster/team cards, clear linked status, prominent useful actions, understandable build comparisons and recommendations, responsive layouts, approachable defaults with advanced controls progressively disclosed. Preserve all existing functionality, account isolation and saved records. Use actual validated data and appropriate game artwork when available; do not present placeholder artwork, invented build stats or mockup-only controls as functioning features. Final acceptance: a new user can add an account, enter characters and equipment, compose a team, inspect damage, optimize relics and understand recommendations without a tutorial. Visual polish, transitions and consistent responsive styling belong to Phase 9 unless necessary for functional use earlier. This entry documents an approved decision, not completed UI implementation.

## Approved saved-build consolidation (2026-12-07)
Owner approved retiring the standalone My Builds navigation after its management capabilities move into Build Studio. Saved character_builds rows and inventory remain unchanged. Build Studio now selects among builds for the current character; creates, edits/renames, duplicates and explicitly deletes individual builds; exposes status, role, legacy equipment summaries, recorded/target stats, notes, owned equipment references, and independent combat scenario metadata. Unassigned legacy builds can be linked to an owned character. Duplicate builds copy configuration and references only, never physical inventory. Equipment references remain planning-only; calculations use actually equipped inventory until alternate-loadout simulation is implemented. Suggested Builds remains a separate permanent tab for Phase 8 recommendations; Phase 6I will organize the integrated studio, Phase 9 retains mockup-first UI approval. No schema migration or automatic data deletion. CI/browser validation pending.

## Owner decision — defer saved builds (2026-12-07)
Owner tested the consolidated saved-build experience and requested removing the feature for now. This supersedes the previous saved-build consolidation UI decision. Remove saved-build selection, creation, rename, duplication, deletion, unassigned-build linking, loadout reference management and build-goal editing from Build Studio; keep the standalone My Builds tab absent. Preserve all character_builds records, notes, targets, equipment references and scenario metadata in the database. Continue to use an existing character-associated row for the combat scenario, preferring a row with a saved scenario then sorting by name/ID; no bulk migration or deletion. Actual equipped inventory remains the source of calculated stats. Suggested Builds remains a distinct future recommendation feature. Revisit saved loadout/build management in a later design discussion (no new implementation date committed); Phase 6I/9 mockup-first design plans remain. Roadmap references to existing builds remain preserved. CI and browser validation required.

## Owner-approved calculator completion gates (2026-12-07)
Maintain the centralized [calculator open-items register](calculator-open-items.md) for all known unsupported effects, provisional assumptions and integration gaps. Each item has an assigned resolution milestone and acceptance criteria; close only with evidence and validation or explicit unsupported disposition. Apply the 6D.1 E0 exit gate before advancing to DoT. One authoritative current build per owned character per game account; equipped inventory/progression is the source of truth, alternate loadouts deferred. Suggested Builds stays separate. This is a roadmap/documentation decision, not a completed implementation.
