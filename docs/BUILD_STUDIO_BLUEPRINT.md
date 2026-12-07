# PATHBOUND — Visual Build Studio & Optimizer Blueprint
**Approved design direction:** combine the visual loadout and optimization workflow of Fribbels HSR Optimizer with PATHBOUND's private multi-account cloud sync, team presets, build roadmaps, and existing HTML migration.

## Product goals
1. **Character first:** browse an illustrated roster; open a character to see level, Eidolons, path, element, traces, six relics, Light Cone, recorded stats, build goals, and relevant teams.
2. **Inventory first-class:** each individual relic/Light Cone is an owned item within exactly one game account. Item identity persists between characters. A team duplicate must never copy physical inventory.
3. **Optimizer with evidence:** offer search/filters, constraints, damage/stat optimization, and explainable results only after the game formulas and versioned catalogue are validated with reference builds.
4. **Multiple game accounts:** one PATHBOUND login can manage Main, Destruction, Hunt, Nihility, and future accounts with strict per-user/per-account isolation.
5. **Private migration:** HTML source records must never be published or embedded in public JavaScript. User reviews and confirms imports; preserve source metadata, IDs, notes and duplicate-detection lineage.

## Functional slices
### Slice A — Illustrated Build Studio (first preview)
- Account-scoped character roster with external static portrait metadata and graceful fallbacks.
- Hero character view; six clickable relic slots, Light Cone slot, linked inventory selector.
- Current recorded build stats and stat targets displayed *as recorded*.
- Experimental optimization workspace explicitly marked as not yet calculated.
- Existing management forms remain as fallback for all advanced fields.
- Equip/unequip calls are not atomic at this stage; use a database RPC/transaction before production-grade drag/drop and simultaneous inventory editing.

### Slice B — Rich editors and authoritative equipment state
- Dedicated full screen relic card editor, not raw JSON: type/slot, set/icon, main stat, four substats, roll count, enhancement level, rarity.
- Auto-complete catalogue data for valid characters, Light Cones, sets, paths and elements.
- Equip/swap via an account-owner-validated Postgres transaction or RPC; enforce one relic per slot per character, one Light Cone per character, account isolation and uniqueness.
- Character stat panel: base stats, traces, LC, relics, sets, passive conditions, buffs shown separately with correct provenance.
- Mobile-first responsive card/grid interactions and accessible equipment picker.
- Typed data contracts and unit tests for equipment swapping, constraints, and RLS.

### Slice C — Real optimization
- Use pinned/versioned HSR stat data; validate character, LC, trace and relic coefficients, rounding, level scaling, and conditional set effects.
- Implement a *sheet stats* pipeline, separately from in-combat stats and teammate/enemy effects.
- Character-aware weighted relic scoring with transparent formulas (label as heuristic, not DPS).
- Optimizer candidate search across owned pieces, with set constraints, stat minima, speed breakpoints, locked items and team reservation flags.
- Validate against Fribbels and user-provided screenshots for reproducible supported characters/versions; unsupported interactions show unavailable instead of fake outputs.
- Separate summary score, candidate ranking, expected combat effects and optimized equipment application.
- Long searches may require workers or a backend because browser UI logic alone cannot reliably search all combinations at scale.

### Slice D — Teams, roadmaps, and migration readiness
- Four-member visual team composer, per-team build snapshots and buff configurations.
- Roadmap tasks reference characters/builds with priority/status and equipment goals.
- Account Overview: owner and account-specific counts, progress summaries and sync status.
- Private import preview comparing the original HTML account records with current cloud test records; dedupe by approved account/character/team identifiers; preserve unknown HTML fields in source_metadata.
- Add Main account (Evanescia, Aha, Yao Guang, Huohuo) from confirmed user data; do not invent missing relic details or stats.
- Always snapshot/export records before merging. Make the import repeatable and rollbackable.

## Current status
- Phase 1/2 foundations: live.
- Phase 3 SQL and generic cloud CRUD: deployed and manually tested by owner.
- Slice A: first visual preview in progress; the optimization engine **is not implemented**.
- Original HTML user data import: still Phase 4, after design/data structures support it.
- Avoid repackaging or copying Fribbels UI code/assets; use it as a workflow reference. Verify any game asset service license and reliability before production dependence.

## Attribution
- Workflow reference: https://github.com/fribbels/hsr-optimizer
- Character art metadata reference: https://vizualabstract.github.io/StarRailStaticAPI/

## Approved UI implementation strategy (2026-12-07)
Owner approved deferring the full cosmetic redesign until Phase 9 while fixing functional usability blockers now. Current work must prioritize consistent catalogue/owned-record selectors, automatic field population, removing unnecessary raw JSON entry, valid selections, clear instructions and actionable errors. Avoid reworking visual styling repeatedly during calculator development. Phase 6I remains the calculator/Build Studio organization milestone after 6H; Phase 9 follows the optimizer and Suggested Builds implementation.

**Phase 9 mockup-first approval gate:** before coding the full redesign, prepare representative visual mockups for owner review and explicit approval. Cover navigation, visual theme/colors, typography, character and equipment cards, team editor, inventory, Build Studio/calculator, optimizer, recommendations, roadmap and account overview, including desktop/tablet/mobile layouts. Iterate on the mockups with the owner before choosing the design system and implementing it. The approved concept is a polished HSR companion app, not generic database forms: illustrated roster/team cards, clear linked status, prominent useful actions, understandable build comparisons and recommendations, responsive layouts, approachable defaults with advanced controls progressively disclosed. Preserve all existing functionality, account isolation and saved records. Use actual validated data and appropriate game artwork when available; do not present placeholder artwork, invented build stats or mockup-only controls as functioning features. Final acceptance: a new user can add an account, enter characters and equipment, compose a team, inspect damage, optimize relics and understand recommendations without a tutorial. Visual polish, transitions and consistent responsive styling belong to Phase 9 unless necessary for functional use earlier. This entry documents an approved decision, not completed UI implementation.
