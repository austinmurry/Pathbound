# PATHBOUND Phase 6B — Game-data reconciliation and safe updates

Verified 2026-12-06 against the public pinned indexed and independent raw release sources.

## Results of the source check

| Source | Commit | Commit date | Schema |
|---|---|---|---|
| PATHBOUND's nine-index StarRailRes snapshot | `03907e798b46f9eb109a1f882055cdf49ce3d374` | 2026-11-11 | `index_new/en/` (PATHBOUND-compatible) |
| StarRailRes master | same commit | 2026-11-11 | compatible; no newer indexed commit |
| DimbreathBot/TurnBasedGameData main | `957e082a26122ad5a9f41d7b7746a363c7fcef25` | 2026-12-01 | raw `ExcelOutput`, **not** drop-in compatible |

### Indexed snapshot inventory

- 99 character entries, including ten distinct `{NICKNAME}` Trailblazer variants.
- 172 Light Cones.
- 64 relic/planar set entries.
- 806 character skills, 654 Eidolon descriptions, 1,990 trace nodes.
- 99 character promotion tables, 172 Light Cone promotion tables, 172 S1–S5 Light Cone coefficient tables.
- All current referenced character skills, Eidolons, traces, character/Light Cone promotions, and Light Cone ranks resolve.
- **Important:** 126 referenced ability IDs have no numeric `params` array. This can be legitimate (descriptive mechanics), so the validator requires the record to exist but does not invent coefficients.

### December 1 raw-data reconciliation

The raw-data release includes 95 character IDs, all present in the pinned
indexed roster. The pinned index includes four additional Fate collaboration
character IDs **not** found in raw `AvatarConfig.json`:

- `1014`: Saber
- `1015`: Archer
- `1508`: Rin Tohsaka
- `1509`: Gilgamesh

**Do not delete these characters to make the two sources match.**

The raw `EquipmentConfig.json` contains 172 Light Cone IDs: exactly the
same IDs as the pinned indexed source, with no additions or missing entries
in the December 1 source.

The newer raw-source date therefore does **not** establish that PATHBOUND's
indexed roster is missing any characters or Light Cones. It may contain
other numerical/game-mechanic changes that have **not yet** been compared,
so combat calculations must still be individually validated.

### Existing game-data constraints

- The catalogue is **source entries**, not an authoritative current-playable
  release list. Some forms and characters may have availability restrictions.
- PATHBOUND uses original numeric game IDs for new character and Light Cone
  roster additions; duplicate display names cannot be treated as the same form.
- The raw source calls Lightning `Thunder`, and HSR Paths use internal
  labels such as `Warrior` (Destruction), `Knight` (Preservation),
  `Shaman` (Harmony). Display normalization does not rewrite game IDs.
- The dataset is only the ability/reference catalogue. It does not prove
  complete executable character/equipment effect coverage.

## Changes implemented

1. Shared `src/gameDataIntegrity.ts` validates all nine indexes and their
   cross-references, promotion tables, and S1–S5 cone tables.
2. Build Studio refuses to use a partially loaded or invalid catalogue.
3. Game Library → Calculation coverage exposes the dated pinned revision,
   index counts, missing-reference alerts, and source compatibility notices.
4. User-visible Paths and Lightning names are normalized while preserving
   the original game IDs used by calculations and inventory records.
5. `scripts/check-game-data.mjs` compares the latest indexed commit with
   the pinned revision, audits references, and reconciles character and cone
   IDs with the latest independent release data.
6. `.github/workflows/game-data-audit.yml` runs the **read-only audit**
   weekly or on manual dispatch, saving a JSON/Markdown report as a CI
   artifact; **never** changes source revisions or private user records.
7. `tests/game-data-integrity.test.mjs` verifies schema failures,
   valid non-numeric skills, and source path/element handling.

## Safe game-data update procedure

1. Run GitHub → Actions → **HSR Game Data Audit** → Run workflow.
2. Review the indexed source commit and the raw release ID comparison,
   ensuring collaboration-only and Trailblazer variants remain present.
3. If a new compatible indexed revision exists, inspect added/removed IDs
   **and changed** character, Light Cone, relic, skill and Eidolon records.
4. Check the source license and ensure character/Light Cone artwork works;
   never substitute raw ExcelOutput files directly into `index_new`.
5. Change `GAME_DATA_VERSION` and `GAME_DATA_INDEXED_DATE` together in
   `src/hsrStats.ts` **only after** verified schema and reference integrity.
6. Run automated unit tests and the production build; add regression fixtures
   for any changed character ability/equipment formulas and any new mechanic.
7. Deploy the pinned revision through GitHub Pages CI; preserve
   `game_character_id` and `game_light_cone_id` stored in Supabase.

The weekly audit is **not an automatic release-upgrade system**. It flags
candidate source changes for review, because source freshness does not imply
the formulas and game-mechanic implementations are ready.

## Phase status

**6B source reconciliation and validation infrastructure: complete against the
public sources checked on 2026-12-06.** Freshness must be rechecked whenever
new upstream data or game versions arrive. Numeric skill/kit mechanics remain
Phase 6C–6H work, not guaranteed by this milestone.

Next: Phase 6C, a reusable typed character/equipment/team effect adapter with
character ID, triggering event, target, duration, stacks and validation state.
