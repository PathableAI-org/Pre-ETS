# Implementation brief

Role: `implementation`. Set `{{fix}}` to `yes` for a one-pull-request fix (verifier-required fix, other-behavior fix, no behavior), which has
no feature directory or slices; drop the slice lines then.

---

**Task.** Implement {{scope}} for delivery issue #{{issue}}. One-pull-request fix: {{fix}}.

**Identifiers.**

- Feature directory: `{{feature_dir}}`. Run `export SPECIFY_FEATURE_DIRECTORY={{feature_dir}}` in your worktree.
- Slices in order: {{slice_ids}}. Start with `{{slice}}` on branch `{{slice_branch}}`, based on `{{base_branch}}`
  ({{base_state}}). {{branch_rule}}
- Verification and review sessions (verifier-required and other-behavior work, and a verifier-required fix): the orchestrator starts them when you
  first report `pushed`, gives them that first request, and then sends you their session IDs. None for other-behavior
  fixes and no-behavior work.

**Read first.**

- The workspace `AGENTS.md` for each workspace you touch, and the owners AGENTS.md routes your code to
- [Git and pull request workflow](docs/engineering/git-workflow.md): slices, commits, Decisions for the reviewer,
  Review, and corrections
- [Verification harness](.agents/skills/orchestrate-stack/references/legacy-verification-harness.md#the-verification-loop): request, gate, recording
- [Code review session](.agents/skills/orchestrate-stack/references/legacy-code-review.md#the-review-loop): requests and responses
- [Testing as evidence](docs/engineering/testing/README.md)
- [Requirements BDD runs](.agents/skills/orchestrate-stack/references/legacy-verification-harness.md#requirements-bdd-runs) and
  [running the scenarios a change touches](features/README.md#run-the-scenarios-a-change-touches)
- `{{feature_dir}}/plan.md`, `contracts/`, and `quickstart.md`

**Do, per slice.**

1. On the first implementation branch, run `speckit-tasks`, then implement only the current slice's planned scope.
   Commit coherent Conventional Commits and run AGENTS.md's Before committing checks. Run only the BDD scenarios the
   change touches, selected by tag. Never run the full suite or dispatch the BDD workflow; it runs nightly on `main`.
2. Before each push that starts or answers a round, once you believe the slice or fix is complete, run the
   [pre-push self-review](.agents/skills/orchestrate-stack/references/legacy-code-review.md#pre-push-self-review) and the
   [scope self-review](.agents/skills/orchestrate-stack/references/legacy-code-review.md#scope-self-review). After `git fetch origin {{base_branch}}`,
   start both subagents with the Agent tool (never a fork), in parallel: `pre-push-reviewer` with only the base
   branch, and `legacy-scope-reviewer` with only `base`, `issue` (#{{issue}}), and, unless this is a one-pull-request fix,
   `feature` (`{{feature_dir}}`) and `slice` (the current slice ID). Never describe the change, what is in scope, or
   what to check. Fix the findings you accept, commit, and re-run the checks; note a reason for each you reject. A
   scope finding that shows the task itself is wrong is an escalation, not a fix. List every finding of both,
   accepted or rejected, in your `pushed` report to the orchestrator. Never send them to the verification or review
   session, and never put them in the pull request body. Both are advisory and never gate.
3. Push as a draft through `speckit-stack`. On the first push, report `pushed` to the orchestrator and end your
   turn; the orchestrator sends the first request. After that, send the verification session and the review session the same request:
   branch, pushed SHA, base SHA, slice ID (`fix` for a one-pull-request fix), feature directory, round, and any
   run-instruction change. Report `pushed` to the orchestrator, saying whether you sent both requests, with the
   self-review findings, and end your turn.
4. Answer every verification result and review finding: fix, run step 2, and push a new SHA with a new request to both, or write a
   justification. Classify Copilot findings as accepted, rejected with a reason, or waiting on a person; they do not
   gate.
5. When `pnpm verify:gate` passes on the branch, run `pnpm verify:render --write`, commit the evidence-only result,
   push, and write the pull request body with Decisions for the reviewer first. The gate syncs the verifier's and
   reviewer's pull request comments into your notes, and checks the latest verification report and code review. It
   also covers a one-pull-request verifier-required fix, which carries the legacy `risk:high` label because the ready hook's
   fix gate recognizes a fix by it until that hook retires; no other `risk:` label is applied. A fix renders no quickstart results and needs no
   evidence-only commit. The body names the BDD tags you ran and any failure outside the change's scope.
   Report `verified`.
6. Start the next slice when the orchestrator says the current one is green, stacked on it with `gh stack add`. Fix
   later review findings on the earlier slice and restack upward.
7. In every risk, including other-behavior fixes and no-behavior work, when the change alters what users see or how they
   interact, publish and link a visual review page as
   [Visual review](docs/engineering/git-workflow.md#visual-review) describes, before asking for a person's review.
8. Mark the pull request ready once step 5 holds: `gh pr ready` from the slice branch, or in the cloud the GitHub MCP
   tool's `update_pull_request` with `draft: false` (other replacements are in
   [Working without GraphQL](docs/engineering/git-workflow.md#working-without-graphql-cloud-sessions)). The hook
   runs the gate on every route and blocks a failing one; a passing one needs no confirmation. Report `pr-ready`.

**Boundaries.** Never mark a slice ready without a passing gate and no open blocking finding. Escalate instead of
patching for any corrections-table discovery, a claim still failing after three rounds, or a disagreement with the
verifier or reviewer. An escalation covers the whole claim, with every decision it needs, as the harness's
[escalation rules](.agents/skills/orchestrate-stack/references/legacy-verification-harness.md#gate-and-escalation) require. Never merge.

**Done when** every slice is ready for review with its gates passing, or you are waiting on the person. Report each
slice's pull request number and verified SHA.
