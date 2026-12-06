# Drift review

This guide is for people. Agents follow the `drift-review` skill of the `pathable-engineering` plugin and this
repository's drift file, [`.agents/drift-review.md`](../../.agents/drift-review.md). When this guide and those disagree,
they win.

Per-pull-request checks see one diff at a time. Lint, Fallow, Copilot, the verifier, and the code reviewer each judge
whether a change is acceptable, not whether an area of the codebase still matches what its owning document promises
after many acceptable changes. The drift review looks for that slow decay. It reviews one area as it stands, files what
it can verify as GitHub issues labelled `drift`, and leaves triage and fixes to a person. A weekly cloud scheduled task
runs the skill against the default branch.

## How a run works

- **Areas.** The drift file lists the areas of the codebase, each with its owning documents and its paths. A run
  reviews one area: the one with the most commits since its last review.
- **What it looks for.** Code that no longer does what its owning document says, module-boundary violations Fallow
  does not catch, duplication, complexity nothing uses, tests that would not notice a broken promise, and misleading
  names. Fallow, lint, and typecheck findings are out of scope, and so are requirements, delivery plans, and `specs/`.
- **Findings.** Every candidate is verified, and at most five are reported, in the same fields the code reviewer uses.
  A run with no finding is a valid result.
- **Issues.** Each finding is one issue labelled `drift`, titled `drift(<area>): <summary>`. A finding that matches an
  open issue becomes a comment on it, and one a person closed as not planned is not refiled unless the code changed.
  Every run comments on the **Drift review log** issue, which is how the next run knows when each area was last
  reviewed. Issues never name a partner or client.

To change the areas, edit the drift file in the same pull request that moves the code or adds the owning document.
