# Drift review

This guide is for people. Agents follow the `drift-review` skill of the `pathable-engineering` plugin and this
repository's drift file, [`.agents/drift-review.md`](../../.agents/drift-review.md). When this guide and those disagree,
they win.

Per-pull-request checks see one diff at a time. Lint, Fallow, Copilot, the verifier and the code reviewer each judge
whether a change is acceptable, not whether an area of the codebase still matches what its owning documents promise
after many acceptable changes. The drift review looks for that slow decay. It reviews one area as it stands, files what
it can verify as GitHub issues labelled `drift`, and leaves triage and fixes to a person. A scheduled cloud task runs
it against the default branch.

## What a run looks for

- **One area at a time.** The drift file divides the codebase into areas, each with its owning documents (specs,
  requirements, operations expectations and workspace agent guidance) and its paths. A run reviews the area that has
  changed most since its last review, so attention follows churn.
- **Decay no single diff shows.** Code that no longer does what its owning document says, module-boundary violations
  Fallow does not catch, duplication, complexity nothing uses, tests that would not notice a broken promise, and
  misleading names. What lint, typecheck and Fallow already report is left to them.
- **Few, verified findings.** Every candidate is verified, and a run reports only a handful, in the same shape as the
  code reviewer's findings. A run with no finding is a valid result.
- **Issues a person can triage.** Each finding becomes one `drift` issue, or a comment on an open issue it matches, and
  a finding a person already closed as not planned is not refiled unless the code changed. A log issue records each
  run, which is how the next run knows when each area was last reviewed.

The drift file's areas change with the code: a pull request that moves an area's code or adds an owning document
updates the drift file too.
