# Pathbound

Multi-account Honkai: Star Rail build tracker and verified team combat planner.

## Project status

Foundation in progress. The current single-file dashboard is preserved separately during migration. No personal game-account data belongs in the public repository.

## Approved launch scope

- One login supports multiple independent game accounts.
- Add Game Account, Rename Account, Duplicate Team, Import Account and Account Overview.
- Account Overview is separate from Suggested Builds.
- Suggested Builds and My Builds are separate; owned relics, traces, Light Cones, teams and progress remain account-specific.
- Import must never overwrite existing data without explicit confirmation.
- Duplicate Team copies only team composition/configuration, never physical relic inventory.
- Responsive installable PWA with GitHub Pages hosting.
- Supabase Auth and Row Level Security-protected cloud sync, with offline local caching and JSON backup.
- Verified sheet-stat calculations and conditional combat calculations; unsupported mechanics must be labeled unavailable, not guessed.

## Tech plan

React, TypeScript, Vite, GitHub Pages, Supabase, IndexedDB and automated tests.

## Security

Never commit credentials, personal builds, service-role keys, or personal game-account exports. Use row-level security for private data.
