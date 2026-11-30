---
name: speckit-stack
description: Inspect, revise, restack, and validate a Pre-ETS specification, plan, and implementation-slice pull-request stack with gh stack. Does not change requirements or delivery plans.
---

# Spec Kit stack

Follow the [requirements guide](../../../docs/requirements/README.md#public-source-attribution)’s public-source
attribution rule: never name a specific partner or client in public repository artifacts or GitHub titles/bodies.
Use generic attribution and check prose, examples, quotations, filenames, link labels, and URLs for identifying
names or abbreviations.

Read [Git and pull request workflow](../../../docs/engineering/git-workflow.md) before any operation. It owns phase
boundaries, branch names, merge timing, commit titles, artifact retention, and correction ownership. This skill
supplies the commands. It does not reimplement Git, edit requirements, edit delivery plans, or update delivery issues.

Use `gh stack` when `gh stack --help` succeeds. If it is missing, install `github/gh-stack` locally and continue.
Where GitHub GraphQL is blocked, as in Claude Code cloud sessions, `gh stack submit`, marking ready, merging, and
every `gh pr` subcommand fail with a GraphQL error; use the REST and GitHub MCP replacements in
[Working without GraphQL](../../../docs/engineering/git-workflow.md#working-without-graphql-cloud-sessions)
for those steps, and keep `gh stack init`, `add`, `rebase`, and `push`, which are local Git.
Report unavailable GitHub access instead of assuming reviews, checks, or issue state. Use non-interactive commands
only. Do not run `gh stack modify`, interactive `gh stack submit`, `git push --force`, or `git reset --hard`.

`gh stack submit --auto` creates draft pull requests. Copy the matching body from
`.github/PULL_REQUEST_TEMPLATE/` with `gh pr edit --body-file`, and set a Conventional Commit title. Without GraphQL,
create each draft bottom to top with that title and body, then link the stack, in the order the workflow guide's
"Open pull requests in order" gives. Specification
and plan bodies say `Contributes to #<issue>`. An implementation body says `Closes #<issue>` only when that issue's
completion evidence is satisfied.

## Safety

Read-only operations are inspect and validate. Rebase, push, pull-request creation, marking ready, and merge write
state. Do not start a write while a `gh stack` rebase or modify is paused. Resume or abort that operation first,
from the worktree that owns it.

Before rebase, push, or merge:

1. `git status` is clean in this worktree.
2. `git worktree list` shows no affected branch checked out elsewhere.
3. Affected branches have no unpushed commits owned by another worktree.
4. `git fetch` has completed.

Stop when any check fails. A rejected `--force-with-lease` means the remote moved; fetch and inspect, then stop
unless the fetched state is understood and still owned here. Do not declare a restack or merge complete until
`gh stack view --json` shows the expected parents and pull-request bases. If the JSON shape is unfamiliar, confirm
the same facts with `gh pr view --json baseRefName,headRefName,state,isDraft,reviewDecision,statusCheckRollup`.
Without GraphQL, read the same facts from the stacks and pulls REST routes the workflow guide lists.

## Inspect

Identify the delivery issue from the request or from the feature's delivery-authority section. Read it without
editing it. Find `specs/{number}-{slug}/`, then the branches `{number}-{slug}`, `{number}-{slug}-plan`, and
`{number}-{slug}-impl`. Set `SPECIFY_FEATURE_DIRECTORY` to that directory before any Spec Kit command. Planning
and tasks read that variable or the checkout-local `.specify/feature.json`. They do not derive the directory from
the branch name. A new worktree has no `feature.json`, and a stale file can select another feature. Do not commit
`feature.json`.

Report, from `gh stack view --json`, `gh pr view`, and `git worktree list` (without GraphQL, the REST reads in the
workflow guide replace the first two):

- branch order and pull-request bases
- draft, review, and check state
- dirty worktrees and unpushed commits
- whether the local stack catalog matches the open pull requests

Do not adopt or link an untracked stack during inspection.

## Open a phase

Start from current `origin/main` unless the request names an existing feature branch.

1. Run `$speckit-specify` for exactly one delivery issue. Let `speckit.git.feature` create `{number}-{slug}`.
   Clarification stays on that branch. Do not run `$speckit-plan` there.
2. Adopt it with `gh stack init <number>-<slug>` if it is not already in a stack.
3. Submit the draft specification pull request. Its diff may contain `spec.md`, `verification.md`, and
   `specs/<feature>/checklists/**`.
4. Continue from the predecessor only after choosing the path that matches its pull request:
   - While that pull request is open, check out its branch and run `gh stack add <number>-<slug>-plan` or
     `gh stack add <number>-<slug>-impl`. The new branch stays in the same stack.
   - After that pull request has merged, do not run `gh stack add` on the completed stack. Fetch `origin/main`,
     create `<number>-<slug>-plan` or `<number>-<slug>-impl` from that commit, and run `gh stack init` so the new
     branch is its own stack targeting `main`. Keep the original Spec Kit number and `specs/<number>-<slug>/`
     directory. A completed stack cannot be extended; `gh stack submit` starts the new stack instead.
5. Run `$speckit-plan` only on the plan branch, and `$speckit-tasks` plus implementation only on an implementation
   branch. The first slice in `plan.md` uses `<number>-<slug>-impl`. Each further slice uses
   `gh stack add <number>-<slug>-impl-<slice>` when the predecessor pull request is still open, and the same
   new-stack path after it has merged. Implement only the current slice's planned scope on its branch.

Do not run a Spec Kit auto-commit while generated output, reports, or temporary probes are in the worktree.
`.specify/extensions/git/scripts/bash/auto-commit.sh` runs `git add .` immediately before it commits, so
unstaging those files does not keep them out. Remove them, or leave them ignored, before invoking the hook.
Commit implementation work as explicit Conventional Commits. The implementation auto-commit hook is disabled.

For a recorded one-pull-request exception, say which gates are combined in the body and target `main`. Do not
invent an exception because a stack is inconvenient.

Mark a draft ready with `gh pr ready` only after validate passes and the task is to request review. Without
GraphQL, use the REST ready route or the GitHub MCP tool's `update_pull_request` with `draft: false`. Marking ready
needs no person's confirmation, but the project's ready hook still runs the gate below on every route and blocks the
attempt when it fails. For an
implementation slice, also require that the latest verification report passes
[the verification gate](../orchestrate-stack/references/legacy-verification-harness.md#gate-and-escalation): every telemetry row
assigned to the slice is usable, every full claim is `established`, every other result matches a limitation already
approved in `verification.md` or `plan.md`, and there is no `violated` result or forbidden telemetry finding. The
report must cover the pushed SHA, or the diff from its verified SHA must be evidence-only:
`git diff <verified-SHA>..<pushed-SHA>` touches only the feature's `quickstart.md` execution results, and the pull
request body names the verified SHA. After a restack the verified SHA may be off the branch; `git fetch origin
<verified-SHA>` brings it in. Any other change after the verified SHA, including a change to `quickstart.md`
steps, needs a new verification request. For verifier-required and other-behavior work, also require that the latest
[code review](../orchestrate-stack/references/legacy-code-review.md#gate-and-escalation) has no open blocking finding or
escalation and covers the pushed SHA under the same evidence-only rule; `pnpm verify:gate` checks both.
Before more intermediate pushes, return it to draft with
`gh pr ready --undo`, or its replacement without GraphQL. Classify Copilot findings as accepted, rejected with a reason, or waiting on a human. Do not
apply them automatically.

## Revise

Classify the discovery with the workflow's ownership table. Stop when it belongs to the delivery or requirements
workflow, and do not encode the proposed change as an accepted decision.

When the owning pull request is open, check out its branch only if this worktree may own it. Edit that phase's
artifacts, commit, then restack upward. When that phase is already on `main`, branch the correction from `main`
and open a new pull request. Do not rewrite the merged commit. Rebase the open stack after the correction lands,
or insert the correction under an in-progress upper review when that review depends on the old decision.

## Restack

From the changed branch, run `gh stack rebase --upstack`. When `main` itself moved, rebase the whole stack so the
bottom includes it. On a conflict, keep unrelated work. Continue only when the resolution is unambiguous. Otherwise
stop and report the files. Use `gh stack rebase --abort` when abandoning the rebase; it restores the pre-rebase
stack.

Bring a lower branch's change into the branches above it only by rebasing, as the workflow guide's
[Corrections](../../../docs/engineering/git-workflow.md#corrections) requires. Never merge a lower branch into an
upper one, with `git merge` or a `git pull` without `--rebase`. If an upper branch already has such a merge
commit, stop and report it rather than running `gh stack rebase --upstack` over it.

When `gh stack rebase --upstack` cannot be used, for example because the stack catalog no longer matches the
branches, rebase with Git from the top branch, after the [Safety](#safety) checks:

```sh
git checkout <top-branch>
git rebase --update-refs --onto <new-base> <old-base>
```

`<new-base>` is the corrected lower branch. `<old-base>` is that branch's tip before the correction, the commit the
branch above it was cut from. `--update-refs` moves every intermediate stacked branch with the rebase. Then confirm each
branch's parent with `gh stack view --json`, or without GraphQL with
`gh api "repos/{owner}/{repo}/stacks?pull_request=<N>"` and each pull request's base.

After a clean rebase, `gh stack push`. Then validate. Run `pnpm verify:gate` on each restacked implementation slice:
a slice whose verified and reviewed commits differ from its new head only in `quickstart.md` execution results keeps
its evidence, even though those commits are now off the branch. Request verification and review again only for the
slices the gate fails.

## Validate

For each open layer, compare `gh pr diff` with the paths allowed for that phase in the workflow guide. Report files
that belong to another phase, especially requirement or delivery-plan edits. A specification diff that adds module
contracts, or an implementation diff that changes acceptance criteria, is a phase violation. For each
implementation slice, report the hand-written file count against the slice in `plan.md` and the
[slice rules](../../../docs/engineering/git-workflow.md#implementation-slices). Report any `specs/`
path outside that feature's `specs/{number}-{slug}/` directory. Other feature directories are historic. Leave them
unchanged when later behavior belongs in `docs/`.

Run formatting for a specification or plan change. For implementation, run the affected typecheck, lint, unit,
property, and BDD checks the change claims. Report checks that were not run. Name decisions whose content changed
and which approvals or evidence need another review. A clean rebase does not renew either.

## Merge

Merge only when a person has approved that phase and every open phase below it, and has explicitly asked to merge.
Passing checks are not approval.
Confirm every upper branch is pushed and its worktree is clean.

When `gh stack view` shows the pull request in a native stack, merge through that phase:

```sh
gh stack merge <pull-request-number> --yes --squash
```

This merges the chosen pull request and every open layer below it, and leaves layers above it open. Without
GraphQL, use the `merge-async` route in the workflow guide, under the same approval. Afterward,
fetch and match the rewritten upper branches. Do not replay the old local commits.

A specification that is still the only pull request, and a recorded one-pull-request exception, have no native
stack. `gh stack merge` applies to stacked pull requests. Merge those with the same approval gates:

```sh
gh pr merge <pull-request-number> --squash
```

Without GraphQL, use the GitHub MCP tool `merge_pull_request` with `merge_method: squash`, under the same approval.
