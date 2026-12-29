# PATHBOUND decision log
Baseline 2026-12-09. Approved decisions supersede older conflicting plans. Source anchors below refer to existing repository records and owner discussions.

| ID | Decision | Status / source |
|---|---|---|
| D01 | One login, independently isolated game accounts, cloud sync across devices; no personal data bundled in public app | Approved; ARCHITECTURE |
| D02 | GitHub Pages frontend, Supabase backend, React/TypeScript/Vite; authenticated RLS, no privileged keys in client | Approved; ARCHITECTURE |
| D03 | Account Overview and Suggested Builds separate; safe import preview, explicit replacement confirmation, backups and dedupe | Approved; ARCHITECTURE / blueprint |
| D04 | Duplicate teams copy configuration, never physical equipment; each owned item has account-scoped identity | Approved; architecture / blueprint |
| D05 | Fribbels-inspired character-first single Build Studio with editing of level, traces, Eidolons, LC and six relics; calculate sheet stats automatically, separate combat stats | Approved; blueprint / owner discussion Dec 4 |
| D06 | Catalogue dropdowns, known main-stat values, four editable substats; cavern sets only head/hands/body/feet, planar only orb/rope; no unnecessary raw JSON inputs | Approved; owner discussion Dec 4–7 |
| D07 | Retain PATHBOUND and implement internal typed adapter, use verified algorithms and pinned stable IDs; no wholesale Fribbels fork | Approved; coverage audit 6A |
| D08 | All supported forms, traces, Eidolons, LC and equipment effects need explicit implementation/validation; missing evidence must not produce guessed outputs | Approved; coverage audit |
| D09 | Retire empty/obsolete surfaces but retain Suggested Builds; Build Studio is canonical current build using actual equipped inventory, alternate saved-build management deferred; preserve legacy rows and metadata | Approved Dec 7; coverage audit supersedes earlier My Builds requirement |
| D10 | Functional usability now (consistent selectors, auto-fill, add-to-roster, errors); full visual redesign Phase 9 after calculator/optimizer/recommendations | Approved Dec 7; blueprint |
| D11 | Phase 6I reorganizes calculator; Phase 9 requires representative mockups and explicit owner approval before implementation, with responsive task-based acceptance | Approved Dec 7; blueprint / coverage audit |
| D12 | Central open-item register with milestone, evidence and tests; E0 family exit gate; CI alone is not game parity | Approved Dec 7; calculator-open-items |
| D13 | Ascended Path rank derived from owned Aha E0–E1 rank 1, E2–E6 rank 2; no manual Faces rank; fail closed on invalid/missing/ambiguous ownership | Approved Dec 7; phase-6d-elation |
| D14 | Maintain curated project records with implementation commits and confirmed test outcomes; raw transcripts initially private; owner subsequently approved publication of the five existing exported Markdown files | Agreed handoff discussion Dec 7–9 |

## Maintenance
Record new approvals with date, rationale, scope and superseded decision IDs. Distinguish proposed choices from owner-approved choices. Link technical evidence rather than duplicate formulas. Do not publish credentials or additional private data/transcripts without explicit approval. Existing archive publication approved Dec 9.


D15 — Owner approved 6D.1D.6A–F focused sequence (global SP, Godmode, Loot damage, secondary scheduling, unified combat, resource audit). Keep 6D.1E independent accuracy gate.

D16 — Owner-approved 2026-12-29 model-selection and handoff policy: GPT-6.2 default for routine work; GPT-6.3 Astra recommended for especially complex mechanics/architecture and major integration or independent accuracy audits; exact usage cost varies and is not asserted. Each batch progress report and handoff names the next recommended model, brief rationale and any advisable manual switch; include the recommendation in CURRENT_STATE and MASTER_ROADMAP. Owner controls model selection and may override. See [agent instructions](../../AGENTS.md). No change to CI, evidence or acceptance gates.
