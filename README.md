# Pathbound

Multi-account Honkai: Star Rail build tracker and verified team combat planner.

## Project status

Phase 6 is under way: the private Supabase-backed account, team, equipment, and Build Studio workflows exist; the verified single-hit and selected character-action calculators are partial. The full HSR roster is **not** yet simulated end to end. See [Phase 6 Feasibility & Coverage Audit](docs/phase-6-coverage-audit.md) and the live Game Library → Calculation Coverage tab. No personal game-account data belongs in the public repository.

## Approved launch scope

- One login supports multiple independent game accounts.
- Add Game Account, Rename Account, Duplicate Team, Import Account and Account Overview.
- Account Overview is separate from Suggested Builds.
- Suggested Builds and My Builds are separate; owned relics, traces, Light Cones, teams and progress remain account-specific.
- Import must never overwrite existing data without explicit confirmation.
- Duplicate Team copies only team composition/configuration, never physical relic inventory.
- Responsive GitHub Pages hosting; installable PWA and offline caching remain requirements to verify, not completed claims.
- Supabase Auth and Row Level Security-protected cloud sync; finish offline local caching and complete JSON backups during the final hardening phase.
- Verified sheet-stat calculations and conditional combat calculations; unsupported mechanics must be labeled unavailable, not guessed.

## Phase 6 current focus

- 6A: Fribbels feasibility and license audit (documented).
- 6B: Stable character/Light Cone IDs, measured reference coverage, nine-index validation and independent source comparison are implemented. See [Source Reconciliation & Safe Updates](docs/phase-6b-source-reconciliation.md). The read-only GitHub Actions audit checks sources weekly; it never replaces a pinned revision automatically.
- 6C in progress: shared typed effect adapter, existing action packet routing, runtime stable set IDs and coverage diagnostics. 6D–6H: complete characters, Eidolons, Light Cones, relic effects and numerical cross-validation (not complete).
- The obsolete empty Combat Lab destination and the inert optimizer teaser are hidden. Suggested Builds remains a permanent, separate tab from My Builds and Build Studio; its recommendation engine is a required Phase 8 feature, currently labeled in development. Actual cloud-backed management screens and saved data are retained.

## Tech plan

React, TypeScript, Vite, GitHub Pages, Supabase, IndexedDB and automated tests.

## Security

Never commit credentials, personal builds, service-role keys, or personal game-account exports. Use row-level security for private data.
