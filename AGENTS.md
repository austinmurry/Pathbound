# PATHBOUND — agent instructions

Before implementation or a handoff, read [current state](docs/project/CURRENT_STATE.md), [master roadmap](docs/project/MASTER_ROADMAP.md), [decision log](docs/project/DECISION_LOG.md) and [open items](docs/project/OPEN_ITEMS.md). Check the actual branch HEAD and CI; reconcile stale historical summaries. Follow owner-approved scope, batch-by-batch validation, and existing acceptance criteria.

## AI model selection and usage (owner-approved, 2026-12-29)

- **GPT-6.2** is the default for routine implementation batches, bounded fixes, regression tests, documentation, UI plumbing and ordinary roadmap discussion. Use an appropriate reasoning effort rather than the maximum by default.
- **GPT-6.3 Astra** is preferred for difficult cross-mechanic combat logic, architectural decisions, major full-team or cross-system integration audits, independent numerical/accuracy audits and persistent failures that need deeper diagnosis. Reserve it for work where deeper reasoning materially improves correctness.
- Higher-cost models/effort may consume more of the shared ChatGPT/Codex allowance, but exact usage and limits vary. Do not invent a multiplier, quota, or remaining allowance. No model choice substitutes for evidence, tests, CI, or owner acceptance.
- At the start of a batch and at each batch completion/handoff, explicitly state the **recommended model for the next work**, whether the owner should stay on the current model or switch (if the current model is known), and a brief reason. Include the next model recommendation in the current-state and roadmap updates. Re-evaluate if scope changes; do not assume the active model or claim it was switched automatically.
- If Astra is recommended, flag that before starting the applicable next batch so the owner can switch manually. The owner remains free to override. Return to GPT-6.2 after high-complexity work when the next task is routine. Carry the recommendation across chats via the repository handoff documents.

Current recommendations are in [current state](docs/project/CURRENT_STATE.md).
