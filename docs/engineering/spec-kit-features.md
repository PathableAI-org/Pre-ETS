# Spec Kit features

Spec Kit stays as optional planning for one delivery issue. Each phase is its own task and its own pull request, run
through the [orchestration loop](orchestration.md) and branched from current `origin/main` after the previous phase's
pull request merges. Every Spec Kit feature has a specification pull request, then an engineering-plan pull request,
then one pull request per implementation slice; specification and plan are never combined. The plan has
`contracts/telemetry.md` only when a claim's channel is server or browser telemetry. No stack
is used unless the person approves one ([Approved stacks](git-workflow.md#approved-stacks)).

| Pull request         | Reviewer                        | Typical artifacts                                                                                     | Approval means                                                           |
| -------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Specification        | Stakeholder or product reviewer | `spec.md`, `verification.md`, specification checklist                                                 | Expectations, observations, and verification obligations are defined     |
| Engineering plan     | Architect or technical reviewer | `plan.md`, `contracts/modules.md`, `contracts/telemetry.md`, `quickstart.md`, supporting design notes | The architecture, telemetry, and slices are a fit for that specification |
| Implementation slice | Engineer or quality reviewer    | Code, instrumentation, tests, evidence for one planned slice                                          | The slice matches the approved specification and plan                    |

The specification pull request does not introduce module structure, public types, or telemetry names. The plan does
not redefine acceptance criteria. [The verification harness](verification-harness.md) owns how telemetry is planned
and each slice verified.

## Loop task properties

Spec Kit is a [task source](git-workflow.md#task-sources). Intake fills the [task file](../../.agents/skills/orchestrate/task-file.md) for its three
kinds of task from this section. It copies the text or names the document that holds it and writes nothing of its own,
so the file is `confirmed: source` and the task starts without a stop. A key not listed keeps its default.

| Key                    | Specification task                 | Engineering-plan task     | Implementation slice                                                        |
| ---------------------- | ---------------------------------- | ------------------------- | --------------------------------------------------------------------------- |
| `source`               | `spec-kit <feature> specification` | `spec-kit <feature> plan` | `spec-kit <feature> slice <ID>`                                             |
| `arrival-branch`       | `yes`                              | `yes`                     | `yes` for the first slice, which carries the person's `tasks.md`; then `no` |
| `branch`               | The branch handed over             | The branch handed over    | As [Spec Kit branches](#spec-kit-branches) names it                         |
| `person-authored`      | `yes`                              | `yes`                     | `no`                                                                        |
| `no-behavior`          | `yes`                              | `yes`                     | `no`                                                                        |
| `approved-items`       | `person`                           | `person`                  | `source`                                                                    |
| `added-reviewers`      | `none`                             | `architecture`            | `none`                                                                      |
| `build-step`           | `none`                             | `none`                    | `speckit-implement`                                                         |
| `evidence-only-commit` | `no`                               | `no`                      | The feature's `quickstart.md`                                               |

For all three, `requirements`, Outcome and Exclusions are the delivery issue's Requirements, Outcome and Out of scope.
For a specification or plan task, In scope names the phase's artifacts from the table above, Acceptance criteria is the
issue's Completion evidence, and the other sections are `none`. A slice fills the rest from its row in `plan.md`'s
slice table:

- **In scope:** the row's decision, and the slice's section of `tasks.md`, by name.
- **Acceptance criteria:** `spec.md`, by name. **User flows:** the `spec.md` user stories the row's claim parts cover,
  by name, or `none` without UI.
- **Claims:** the row's claim parts from `verification.md` (not whole claim IDs), with the limitations it or `plan.md`
  approve for the slice.
- **Procedure:** the row's `quickstart.md` sections, not the whole feature procedure.
- **Plan-held items:** the row's telemetry rows and public signatures, by name, in `contracts/telemetry.md` and
  `contracts/modules.md`.

## Specification and plan tasks

The person authors the specification and the plan outside the loop: `speckit-specify`, then `speckit-clarify`, and later
`speckit-plan`. The person hands the lead the branch, and the lead does not run specify, clarify or plan. The content is
person-authored and has no behavior, as [Task properties](../../.agents/skills/orchestrate/task-file.md#task-properties) sets for both. The task
file carries the delivery issue's requirement IDs, and the lead runs the classifier with it. There is nothing to
approve, and the slices carry the verification. The architecture reviewer is added to every engineering-plan task,
because the plan decides module boundaries and public contracts.

## Implementation slices

After the plan merges, the person runs `speckit-tasks` on the first implementation branch and hands the lead that branch
with the first slice; `tasks.md` is part of the first slice's pull request, not a separate one. The loop runs no Spec Kit
command that writes Spec Kit artifacts, with one exception: a slice's build step is the loop's implementer running
`speckit-implement` on the slice branch, and the lead keeps that skill's Lead steps. Each slice is one task:

- **One decision.** The slice carries one reviewable decision.
- **Size.** It follows the size rule at the top of the
  [Git and pull request workflow](git-workflow.md#git-and-pull-request-workflow), with lockfiles and generated output listed
  separately. When no coherent stopping point exists below about 20, the plan and the pull request body say why. Do not
  split one decision only to meet the number.
- **Vertical.** It passes CI, `pnpm check:unused`, and `pnpm check:health` on its own. A public contract lands with its
  first consumer and evidence.
- **Verified by the loop.** Its approved items are the ones [its task file](#loop-task-properties) takes from the
  merged artifacts, so starting it needs no new approval: the person approved the claims and contracts by approving
  the specification and plan pull requests. A slice counts only the parts of claims it advances, as the plan assigns
  them; a `not established` or `blocked` result passes the verifier gate only when `verification.md` or `plan.md`
  already approves that limitation for that slice
  ([verification by risk](verification-harness.md#verification-by-risk)). When a slice needs an item its merged
  artifacts do not carry (for example a claim for an irreversible change the plan did not foresee), that is a
  correction under [Corrections](git-workflow.md#corrections), not a new approval.
- **Evidence-only commit.** After the verified head a slice may add one commit that records `quickstart.md` execution
  results and nothing else, as the [`speckit-implement`](../../.agents/skills/speckit-implement/SKILL.md) skill's Lead
  steps set out. It needs no new verification or review round, and the pull request body names the verified head.

If the planned slices cannot meet these rules, correct the plan through [Corrections](git-workflow.md#corrections) rather than letting
a slice grow.

## Spec Kit branches

Spec Kit allocates the feature number and creates the specification branch as `{number}-{slug}`, and that number must
match `specs/{number}-{slug}/`. The plan branch is `{number}-{slug}-plan`, the first slice is `{number}-{slug}-impl`,
and each further slice is `{number}-{slug}-impl-<slice>` with the slice ID from `plan.md`. Each later branch is created
from updated `origin/main` once the previous pull request has merged, keeping the feature number and
`specs/{number}-{slug}/` so branch validation finds the directory. Do not call `speckit.git.feature` for later
branches. Do not put the GitHub issue number in a branch name, because the sequences differ; name the issue in the
title and body.

Before planning, tasks, or implementation, set `SPECIFY_FEATURE_DIRECTORY` to
`specs/{number}-{slug}`. Spec Kit resolves the feature directory from that variable or from `.specify/feature.json`,
which is per checkout and not committed. Set the variable again when resuming in another worktree or switching
features, so a missing or stale `feature.json` cannot point at a different spec.
