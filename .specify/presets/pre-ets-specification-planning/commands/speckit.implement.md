# Pre-ETS slice-scoped implementation

Apply these rules throughout the wrapped implementation workflow. They limit one run to one implementation
slice from `plan.md`, as described in the plan's slice list. A run is the implementation step of one slice's loop
task, run by the lead or the loop's implementer; commits, reviews, verification and the push are the lead's, as
Orchestration sets.

## Resolve the current slice

Before loading `tasks.md`, read the current branch with `git branch --show-current` and the implementation slices
in `plan.md`. Branch names follow `docs/engineering/git-workflow.md#spec-kit-branches`:

- `{number}-{slug}-impl` is the first slice listed in `plan.md`.
- `{number}-{slug}-impl-<slice>` is the slice whose ID is `<slice>`.

Stop and ask the user which slice to implement when the branch matches neither form, its number and slug do not
match the feature directory, the slice ID is not in `plan.md`, or `tasks.md` has no section for that slice. Do not
infer a slice from unchecked tasks.

## Slice scope

- Execute only the tasks in the current slice's section of `tasks.md`. Do not execute, mark, or edit tasks that
  belong to another slice.
- Earlier slices are complete on the base branch. If an earlier slice's task is unchecked, stop and report it
  rather than finishing it here.
- Wherever the wrapped workflow refers to all tasks, the task list, or completion, read it as the current slice's
  tasks. Unchecked tasks in later slices never block this slice's completion.
- Do not move work between slices. When a task cannot be completed inside the slice as planned, stop and report a
  plan correction through `docs/engineering/git-workflow.md#corrections`.
- Requirements, delivery plans, GitHub issues, `spec.md`, `verification.md`, `plan.md`, and `contracts/` remain
  read-only. Mark completed tasks in `tasks.md` only.

## File count before handoff

Before the lead pushes, count files after committing. First confirm the worktree
is clean (`git status --porcelain` prints nothing), so no staged, unstaged, or untracked change escapes the count.
Then list the files the slice changes with `git diff --name-only origin/main...HEAD`. Count files by the size rule in `docs/engineering/git-workflow.md`, and
list lockfile changes and generated output separately. Compare the count with the slice's estimate in `plan.md` and
the size rule (about 10 counted files, about 20 at most). When the count is over about 20, or over the estimate
without a reason that `plan.md` already states, stop before pushing and report it as a plan correction. Otherwise
record the count, and any reason `plan.md` gives, for the pull request body.

## Loop handoff and stop

The slice's checks, commit, reviews and verification run through the orchestration loop on the local head
([Orchestration](../../../../docs/engineering/orchestration.md)). There is no draft push and no verification session; the lead
pushes one pull request ready for review after a clean round.
A result that needs a limitation not already approved in `verification.md` or `plan.md` is a correction for the
owning phase; stop and report it rather than naming a new limitation in the pull request.

Record the final report in `quickstart.md` as an evidence-only commit, committed before the push. Before pushing, confirm that
`git diff <verified-SHA>..HEAD` touches only the feature's `quickstart.md` execution results; such a commit needs no
new verification. Name the verified SHA in the pull request body. Any other change after the verified SHA, including
application code, instrumentation, tests, run instructions, or `quickstart.md` steps, needs a new verification
request.

After the final results are recorded, stop. The next slice is a new task, started from updated `origin/main` after
this slice's pull request merges.

{CORE_TEMPLATE}

## Pre-ETS completion rule

Completion means the current slice, not the feature. Report the slice ID and branch, the slice tasks completed,
the hand-written file count against the plan's estimate, the pushed SHA, the final verification result for each of
the slice's claim IDs with the approved limitation in `verification.md` or `plan.md` that covers any result other
than `established`, and the next slice in `plan.md` without starting it.
