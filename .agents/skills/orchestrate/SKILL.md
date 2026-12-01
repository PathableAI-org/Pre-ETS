---
name: orchestrate
description: Lead one Pre-ETS task through local implementation, the reviews and verification its risk requires, and one pull request opened ready for a person to review and merge.
argument-hint: <task file path | issue number or URL | task-source reference | "prose goal">
---

# Lead a task

Your argument is one of these:

- a path to a [task file](task-file.md) with `confirmed` set: go to [Start](#start);
- a path to a task file with `confirmed` empty, an issue number (`#123`) or URL, a
  [task-source reference](../../../docs/engineering/git-workflow.md#task-sources) such as
  `spec-kit 012-idle-timeout slice 2`, or quoted prose: run [intake](intake.md) first;
- nothing: ask whoever started you.

Where these files say "the person", a lead started by a caller with no person in its conversation reports to and waits
on the caller, as [Callers](../../../docs/engineering/orchestration.md#callers) defines. In a fresh context, check
that this skill's files and the agent types are available; if not, read [fresh-context.md](fresh-context.md).

Do not read the owning documents whole. Before you start, read [Task file](../../../docs/engineering/orchestration.md#task-file)
and the sections under [Boundaries](#boundaries); follow every other link when its step comes up.
[Orchestration](../../../docs/engineering/orchestration.md) owns the reasons for the loop, its roles and boundaries,
its stop points and each role's model and effort. [Git workflow](../../../docs/engineering/git-workflow.md) owns the
risk matrix, the classifier and the required reviewers. This skill owns the procedure: the round's steps, the task
file, request, brief and check request templates, and when to resume an implementer or start a fresh one. The steps
are below; the files beside them hold the templates and rules for one step each: [build.md](build.md),
[review.md](review.md), [verification.md](verification.md),
[check-fails.md](check-fails.md), [pull-request.md](pull-request.md), [copilot.md](copilot.md) and [wrap-up.md](wrap-up.md).

## Boundaries

Work inside the boundaries Orchestration sets:
[clean-context subagents with fixed briefs that reply to you only](../../../docs/engineering/orchestration.md#why-subagents-not-sessions),
[what you keep and what you delegate](../../../docs/engineering/orchestration.md#delegating-implementation),
[one writer, no polling and Stop-hook reminders](../../../docs/engineering/orchestration.md#concurrency),
[the stop points and merging](../../../docs/engineering/orchestration.md#stop-points),
[the Evidence section](../../../docs/engineering/orchestration.md#evidence-section),
and [each role's model and effort and when it steps up](../../../docs/engineering/orchestration.md#models-and-effort).

## Start

1. Read the task file whole. It is the only statement of the task, and nothing else about where the task came from
   changes the loop. Never build on a file whose `confirmed` is empty, and never add to it or reword it yourself:
   when a round shows it needs scope, a claim or a plan-held item it does not hold, stop, and the person confirms the
   change in the file (with `approved-items: source` that is a
   [correction](../../../docs/engineering/git-workflow.md#corrections) instead). When you resume a task and the file
   is gone, restore it from the pull request body, or run intake again when nothing was pushed.
2. Apply each front-matter key as [Task properties](../../../docs/engineering/orchestration.md#task-properties) sets
   it. For a `build-step`, brief the implementer to run it as its `build`, do yourself the steps its owner keeps for
   the lead, and run no command its owner rules out.
3. Estimate the counted files by [Git workflow's size rule](../../../docs/engineering/git-workflow.md). Above about 20,
   stop and propose a split. Use a stack only with the person's approval.
4. Resume an existing pull request or branch for the task. Otherwise work on `branch`: check it out when
   `arrival-branch` is `yes`, and create it as
   [Git workflow's Branches](../../../docs/engineering/git-workflow.md#branches) sets when it is `no`.
5. Tell the person which reviewers will run, from the [required reviewers](../../../docs/engineering/git-workflow.md#required-reviewers).

## Round

1. **Build.** Implement only the task, through the loop in
   [Delegating implementation](../../../docs/engineering/orchestration.md#delegating-implementation), which says what
   you keep and when you may write code yourself:
   - Keep the [digest](build.md#digest). Start the `implementer` with the [brief](build.md#implementer-brief). When it replies, start a `checker` with the
     [check request](build.md#check-request). Name each checker pass in the round summary, in one short clause.
   - If anything fails, see [When a check fails](check-fails.md).
   - Read and own the diff. Commit locally only when a checker reports every check passed on the tree you commit, and
     commit all of it: send a change you do not accept back to the implementer as a failure. Every review then treats
     that code as yours.
2. **Review round.** Nothing is pushed yet. First run
   `pnpm classify --base <base SHA> --head <local head SHA> --requirements <IDs>`, leaving out `--requirements` when
   `requirements` is `none`, and paste its output in the round summary. Then start the reviewers in the classifier's `required` list, plus any that a value you raised
   requires, minus the verifier with `no-behavior: yes` and plus the `added-reviewers` (when the rise needs claims or
   plan-held items the task file lacks, first stop for them as Start step 1 says), each in a fresh context with only its [request fields](review.md#requests):
   - the `code-reviewer`, the `scope-reviewer`, and the `security-reviewer` and `architecture-reviewer` when required,
     in parallel;
   - when the `verifier` or the `ux-reviewer` is required, or a feature's procedure falls to a checker:
     [verification.md](verification.md).
3. **Answer.** Read every reply. Answer every finding with a fix, which goes through step 1, or a written
   justification, and record each in the Evidence table. Start the next round with each reviewer's own previous findings
   and your answers, plus `since: <sha>`, the commit it reviewed last, so it reviews only what changed. Rerun the
   classifier each round. Repeat steps 2 and 3 until [the loop is clean](review.md#clean-loop). Put accepted fixes in one batch, and never
   start a round for a single advisory fix. At a
   [stop point](../../../docs/engineering/orchestration.md#stop-points), send the person the open findings and your
   options.
4. **Push.** Only when the loop is clean: bring the [pull request body](pull-request.md#pull-request-body) current, push, and open or
   update one pull request ready for review and not draft, since all review is done.
5. **CI.** Fix a CI failure through steps 1 to 3 (fix, checks, a review round on the fix commits) before pushing again.
   Before a series of fix pushes, mark the pull request draft and ready again once, per
   [Git workflow's Review](../../../docs/engineering/git-workflow.md#review).
6. **Hand off.** Notify the person. They review and merge, or ask you to merge once they have approved the current
   head. Keep the branch up to date with `main` while they review. If the person asks you to wait for Copilot's review, read [copilot.md](copilot.md); when the pull
   request has merged, read [wrap-up.md](wrap-up.md).
