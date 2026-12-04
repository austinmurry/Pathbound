# Pathbound 2.0 architecture

## Approved product decisions
1. Account Overview and Suggested Builds are separate views.
2. Imports must be previewed and require explicit confirmation before any replacement.
3. Duplicating a team copies its composition and configuration, never physical relic inventory records.
4. One authenticated Pathbound user may own any number of distinct HSR game accounts.
5. Initial release requires Add Game Account, Rename Account, Duplicate Team, Import Account, Account Overview, My Builds, cloud synchronization, responsive PWA, and a validated sheet/combat-stat engine.

## Data boundaries
- PUBLIC: UI code, generic game definitions, calculation formulas, test fixtures with synthetic data.
- PRIVATE: authenticated user, game accounts, characters/progression, relic inventory, Light Cones, equipped builds, team presets, preferences.
- Each private row is owned by a user and scoped to one game account. Policies must confirm both dimensions.
- A friend signing in must receive a blank profile; do not bundle the developer's three personal game accounts with the app.
- Supabase anon/publishable URL and key may appear in client code, never service-role/secret credentials.

## Implementation milestones
- Foundation: React/Vite, GitHub Pages, responsive screen, no live credentials.
- Backend: Supabase migrations, RLS tests, auth, profile sync, sync status, offline queue and conflict handling.
- Data models: characters, levels, traces, eidolons, Light Cones, relic rolls and inventories, account/team association.
- Calculation: authoritative versioned game data; exact sheet stats; conditional team effects; enemy-dependent stats separately labeled.
- Validation: test actual game screenshots, coefficient/rounding rules and Fribbels results. Unsupported effects show 'unavailable'.
- PWA: installability, offline caching, responsive views and robust backup/export.

## Migration
The original single-file Pathbound HTML includes personal account information and must **not** be uploaded to the public repository. Implement an authenticated, one-time private import into the owner's cloud profile after RLS is validated.
