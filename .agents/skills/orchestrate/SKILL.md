---
name: orchestrate
description: Lead one Pre-ETS task through local implementation, the reviews and verification its risk requires, and one pull request opened ready for a person to review and merge.
---

# Lead a task

Your input is one confirmed [task file](task-file.md). Handed anything else (an issue number, a task from a task
source, a prose goal), run [intake](intake.md) first. A workflow that hands you a confirmed file skips intake.

Do not read the owning documents whole. Before you start, read [Task file](../../../docs/engineering/orchestration.md#task-file)
and the sections under [Boundaries](#boundaries); follow every other link when its step comes up.
[Orchestration](../../../docs/engineering/orchestration.md) owns the reasons for the loop, its roles and boundaries,
its stop points and each role's model and effort. [Git workflow](../../../docs/engineering/git-workflow.md) owns the
risk matrix, the classifier and the required reviewers. This skill owns the procedure: the round's steps, the task
file, request, brief and check request templates, and when to resume an implementer or start a fresh one.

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
   - Start the `implementer` with the [brief](#implementer-brief). When it replies, start a `checker` with the
     [check request](#check-request). Name each checker pass in the round summary, in one short clause.
   - If anything fails, pass the checker's report as written to the implementer that
     [Resume or start fresh](#resume-or-start-fresh) calls for. When the failure shows the design or the brief was
     wrong, settle it yourself and rewrite the brief. When the implementer
     [steps up](../../../docs/engineering/orchestration.md#which-roles-step-up) a rung of
     [the ladder](../../../docs/engineering/orchestration.md#the-ladder), its next run is at the new rung's effort.
     Then start the next checker.
   - Read and own the diff. Commit locally only when a checker reports every check passed on the tree you commit, and
     commit all of it: send a change you do not accept back to the implementer as a failure. Every review then treats
     that code as yours.
2. **Review round.** Nothing is pushed yet. First run
   `pnpm classify --base <base SHA> --head <local head SHA> --requirements <IDs>` and paste its output in the round
   summary. Then start the reviewers in the classifier's `required` list, plus any that a value you raised
   requires, minus the verifier with `no-behavior: yes` and plus the `added-reviewers` (when the rise needs claims or
   plan-held items the task file lacks, first stop for them as Start step 1 says), each in a fresh context with only its [request fields](#requests):
   - the `code-reviewer`, the `scope-reviewer`, and the `security-reviewer` and `architecture-reviewer` when required,
     in parallel;
   - when the `verifier` or the `ux-reviewer` is required, or a feature's procedure falls to a checker, first bring up
     the services (`pre-ets-setup services`) and start one instance of the committed head from a detached worktree in
     the background, with the settings in
     [the verification harness's Environment](../../../docs/engineering/verification-harness.md#environment), which owns
     the instance's UUID, the host-mode tenants and users and the base instance for `walk base`. The verifier and the
     UX reviewer observe that one instance in parallel, attributing evidence as
     [Observation](../../../docs/engineering/verification-harness.md#observation) sets out
     ([Running the head](../../../docs/engineering/orchestration.md#running-the-head)). Only you run the app during
     reviews.
   - the task file's Procedure is run by the verifier when required and walked by the UX reviewer for frontend UI.
     Otherwise start a `checker` with `procedure`, `app` (URL), `tenant` and `credentials` against that instance; it runs
     only the procedure; the feature's BDD and module tests run in step 1's checks, as `pnpm test:bdd` starts its own
     app.
3. **Answer.** Read every reply. Answer every finding with a fix, which goes through step 1, or a written
   justification, and record each in the Evidence table. Start the next round with each reviewer's own previous findings
   and your answers, plus `since: <sha>`, the commit it reviewed last, so it reviews only what changed. Rerun the
   classifier each round. Repeat steps 2 and 3 until no code, security, architecture, UX or verification finding is
   open as blocking, every scope finding is answered, every advisory finding is fixed or justified, the latest
   verification reply, when required, reports every claim established (with `approved-items: source`, every assigned claim part, or a result its approved limitation covers, as [Verification by risk](../../../docs/engineering/verification-harness.md#verification-by-risk) sets) and every approved telemetry row `present`, and
   every procedure check passed. A telemetry row reported `missing` or `violated` is a blocking verification finding. A procedure
   checker's failure goes through step 1 like any checker failure (fix, fresh checker, then a review round on the fix
   commits). Put accepted fixes in one batch, and never
   start a round for a single advisory fix. At a
   [stop point](../../../docs/engineering/orchestration.md#stop-points), send the person the open findings and your
   options.
4. **Push.** Only when the loop is clean: bring the [pull request body](#pull-request-body) current, push, and open or
   update one pull request ready for review and not draft, since all review is done.
5. **CI.** Fix a CI failure through steps 1 to 3 (fix, checks, a review round on the fix commits) before pushing again.
   Before a series of fix pushes, mark the pull request draft and ready again once, per
   [Git workflow's Review](../../../docs/engineering/git-workflow.md#review).
6. **Hand off.** Notify the person. They review and merge, or ask you to merge once they have approved the current
   head. Keep the branch up to date with `main` while they review.

## Requests

Pass these fields and nothing else to each reviewer. Reviewers read the local commits (`git diff <base>...<head>`);
nothing has been pushed. Pass full SHAs from `git rev-parse`.

Code reviewer, scope reviewer, security reviewer and architecture reviewer:

```text
base: <40-character base SHA>
head: <40-character local head SHA>
round: <n>
previous: <its own earlier findings with your answers, or none>
since: <40-character SHA it reviewed last round, or none>
task: <absolute path to the task file>
```

UX reviewer:

```text
base: <40-character base SHA>
head: <40-character local head SHA>
round: <n>
previous: <its own earlier findings with your answers, or none>
since: <40-character SHA it reviewed last round, or none>
app: <URL of the running head, its tenant's host URL>
tenant: <its tracked realm tenant alias>
credentials: <its tracked realm user>
procedure: <the task file's Procedure section, or none>
flows: <the task file's User flows section, never a change description>
walk base: <yes only when the task changes an existing flow; otherwise no>
base app: <URL of an instance you run at the base SHA, when walk base is yes; otherwise none>
```

Verifier:

```text
base: <40-character base SHA>
head: <40-character local head SHA>
round: <n>
previous: <its own earlier findings with your answers, or none>
since: <40-character SHA it reviewed last round, or none>
task: <absolute path to the task file>
app: <URL of the running head>
tenant: <its tracked realm tenant alias>
credentials: <its tracked realm user>
run instructions changed: <what, or none>
bdd results: <the checker's result for the claims' BDD tags, or none>
```

## Digest

Keep one digest per task at `<scratchpad>/digest-<task>.md`: the owning documents and anchors, the files involved, the
settled decisions and short quoted excerpts. It points to a rule or quotes it and never paraphrases it. Update it when a
decision changes. Only the implementer brief carries it, as `context`. Never pass it to the checker or a reviewer,
because it carries your reasoning.

## Implementer brief

The implementer gets the full decided task:

```text
branch: <checked-out branch>
task: <bounded behavior to implement>
files: <files to change or add>
constraints: <owning docs, public contracts and explicit exclusions>
build: <build command to run before replying, or none>
context: <path to the digest for this task>
quick checks: <fast, targeted commands the implementer may run before replying, or none>
app: <may run the app: yes/no>
earlier work: <files holding uncommitted changes from an earlier implementer or from you, each with keep, rework or remove for this task; or none>
report: <the checker failures this task must still fix, quoted as written; or none>
```

`quick checks` are lint or format checks on the changed files, or one test file. Never name a full suite: those stay with
the checker. When `app` is yes, the implementer must stop what it started and report it.

Whenever a fresh implementer starts on a tree that still holds uncommitted work, whether an earlier implementer's or your
own, leave that work in place and say under `earlier work` what to do with each file. Code you write yourself is either
committed after its own checker pass or left uncommitted and listed under `earlier work`. Under `report`, pass only the
failures that still apply to the new task: all of them on a step-up or after about three resumes, and none that a
rewritten design makes moot. A fresh implementer that starts from a committed tree gets `earlier work: none`.

## Resume or start fresh

Run one implementer or one checker at a time, never both: a checker starts only after the implementer has replied. From
the brief until you commit, only implementers edit the tree, unless you take the task back, which ends the
implementers' part in it. Parallel checkers are the exception below.

Resume an implementer only if the tree is as it last saw it, apart from your commit of its own changes; otherwise start
a fresh one with the earlier work listed. Within that rule, resume the same implementer for follow-up on the same task,
including fixes for a checker's report and answers to its questions. Start a fresh one with a fresh brief when the task
changes, when a checker failure makes you rewrite the brief, when you step it up (never a resume of the one that gave
up), or after about three resumes, because each resume carries the whole earlier context.

## Check request

Pass these fields and nothing else to a new `checker`:

```text
branch: <checked-out branch>
checks: <every check AGENTS.md routes for the changed paths and every check the risk row's evidence requires, as commands in order>
procedure: <optional: the task file's Procedure section, only when no verifier or UX reviewer runs it>
app: <optional: URL of the running head, with procedure>
tenant: <optional: springfield, with procedure>
credentials: <optional: verifier, with procedure>
```

Pick `checks` from the checks [`AGENTS.md`](../../../AGENTS.md#before-committing) "Before committing" routes for the
changed paths, plus every check the [risk row](../../../docs/engineering/git-workflow.md#process-by-risk) requires as
evidence. Include `pnpm test:bdd:tags <tags>` for the scenarios the change affects and, when the verifier is required,
for the tags of the claims whose channel is requirements BDD. When the request includes BDD tags, bring up the
services (`pre-ets-setup services`) before that checker runs; the tags run after `pnpm build`. Pass the checker's result for the claims' tags to the
verifier as `bdd results`. A slow suite other than BDD may be split across parallel checkers, each named with its subset; they run together because
they only read the tree. BDD runs are never split across checkers: separate invocations write the same report file and
bypass the suite's own worker coordination, so all BDD tags for a pass go in one checker, run sequentially or in one
invocation.

Leave out the task, the brief's reasoning, the implementer's reply and any expected result; the procedure's expected
observations are the one allowed exception. Start a new checker for every
pass through the checks, and never resume one. Never pass the implementer's quick-check results.

## Pull request body

Use the [change template](../../../.github/PULL_REQUEST_TEMPLATE/change.md) for the structure and fill:

- **Decisions for the reviewer**, as
  [Git workflow](../../../docs/engineering/git-workflow.md#decisions-for-the-reviewer) sets.
- **Risk**, from the classifier's final output, as
  [Recording and changing risk](../../../docs/engineering/git-workflow.md#recording-and-changing-risk) sets: one line
  per value with its floor and the reason for anything above it.
- **Scope** (**Authority** in a template without Scope): the task file, pasted whole in a collapsed block.
- **Evidence**, in the fixed format of [Orchestration](../../../docs/engineering/orchestration.md#evidence-section),
  including, when the verifier ran, the Claims table.
- **Validation**: the checks run and their results.

Use the change template's headings. Pull requests from the loop carry no `risk:` label and are created ready, with
`gh api repos/{owner}/{repo}/pulls -f title=… -f head=… -f base=main -F draft=false -F body=@<file>`. Post no reviewer
findings or records on the pull request.

## Copilot

When the person asks you to wait for Copilot's review, wait. Answer each finding as
[Git workflow's Review](../../../docs/engineering/git-workflow.md#review) says, and never pass Copilot's comments to a
subagent. An accepted fix goes through the implementer, a
checker and a code review of the fix commit before you push it. Reply on the thread and resolve it. Record each finding
in the Evidence table with reviewer `copilot`.

## Wrap-up

When the pull request has merged, remove any worktree you or your subagents left behind, summarize the review results
and checks, and name the [drift review](../../../docs/engineering/drift-review.md#areas) areas the merged diff touched,
by matching its changed paths against each area's pathspecs, so a person can choose whether to review one early. File
nothing.
