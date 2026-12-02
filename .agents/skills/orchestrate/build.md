# Build

Read this at [Round](SKILL.md#round) step 1 to write the digest and the implementer brief, decide whether to resume or start fresh, and run the check step.

## What you keep

You diagnose and decide: read the task and the failing checks, settle the approach within the task's scope, and write
the brief. The `implementer` edits and builds. You run the checks through `pnpm check:task`, which chooses and runs them
mechanically, so the context that wrote the code never chooses or judges them.

You keep the pull request body and the answers to reviewer findings; once you decide a fix, hand it over as a task.
You also keep diagnosis and design: anything whose approach is still open, or that needs a judgment you have not made.
Settle it before briefing.

Delegate everything else, with three exceptions. You write a task whose changes are prose only (documentation, skill and
agent-definition text) yourself, with no implementer brief: its brief would be about as long as the prose. Name it in
your round summary and on the Evidence section's `Lead edits:` line, for example `Lead edit: prose-only task`. You may
take a task back and write it yourself at any step of [the ladder](models-and-effort.md#the-ladder). And you may write
an edit so small that its brief would be at least as long as its diff, such as a one-line fix you decided. Name that
edit in your round summary, for example `Lead edit: one-line import fix in domain index (brief longer than diff)`. What
you write, whether prose, code you take back or a small edit, still goes through the check step, and is reviewed as
[Round](SKILL.md#round) sets; nothing skips the check step.

## Digest

Keep one digest per task at `<scratchpad>/digest-<task>.md`: the owning documents and anchors, the files involved, the
settled decisions and short quoted excerpts. It points to a rule or quotes it, never paraphrases it. Update it when a
decision changes. Only the implementer brief carries it, as `context`; never pass it to the checker or a reviewer.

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
report: <the check failures this task must still fix, quoted as written; or none>
```

`quick checks` are lint or format checks on the changed files, or one test file; never a full suite, which stays with
the check step. When `app` is yes, the implementer must stop what it started and report it.

When a fresh implementer starts on a tree that still holds uncommitted work, an earlier implementer's or your own,
leave it in place and say under `earlier work` what to do with each file. Code you write yourself is either
committed after its own check pass or left uncommitted and listed under `earlier work`. Under `report`, pass only the
failures that still apply: all of them on a step-up or after about three resumes, none that a rewritten design makes
moot. A fresh implementer on a committed tree gets `earlier work: none`.

## Resume or start fresh

Run one implementer at a time, and run the check step only after the implementer has replied. From
the brief until you commit, only implementers edit the tree, unless you take the task back, which ends the implementers' part in it.

Resume an implementer only if the tree is as it last saw it, apart from your commit of its own changes; otherwise start
a fresh one with the earlier work listed. Within that rule, resume the same implementer for follow-up on the same task,
including fixes for a check report and answers to its questions. Start a fresh one with a fresh brief when the task
changes, when a check failure makes you rewrite the brief, when you step it up (never resume the one that gave up),
or after about three resumes.

## Check step

Run `pnpm check:task --base <base SHA>` yourself, from the repository root, on the tree you will commit, adding
`--extra '<command>'` for each extra command the task adds, in order. Run it in the background with its output to a file
in your scratchpad, once per pass: it runs every check even after one fails. Every check pass uses it, including after
your own edit or code you wrote. The command picks the checks for the changed paths, runs all of them and prints the
report ([`scripts/task-checks/selection.ts`](../../../scripts/task-checks/selection.ts) says what it picks), so no one
composes the list by hand. You decide only the extra commands and the services. Put in the extra commands
`pnpm test:bdd:tags <tags>` for the scenarios the change affects and, when the verifier is required, for the tags of the
claims whose channel is requirements BDD, all in one command: separate BDD invocations write the same report file and
bypass the suite's own worker coordination. When the extra commands have BDD tags, or a selected check needs the services
as its workspace's `AGENTS.md` says, bring up the services (`pre-ets-setup services`) before the run. Pass the result for
the claims' tags to the verifier as `bdd results`. Pass a failing report to the implementer as written, as the brief's
`report`. A "Historic specification links" notice needs nothing fixed and does not fail the run: historic
specification folders are not edited ([artifacts](../../../docs/engineering/git-workflow.md#artifacts)).

## Procedure request

Pass these fields and nothing else to a new `checker`, which runs only an approved manual procedure:

```text
branch: <checked-out branch>
procedure: <the task file's Procedure section, only when no verifier or UX reviewer runs it>
app: <URL of the running head, or none>
tenant: <springfield, or none>
credentials: <verifier, or none>
```

Set `app`, `tenant` and `credentials` to `none` when every step of the procedure is a command, as the
[Command channel](../../../docs/engineering/verification-harness.md#telemetry-follows-verification) describes. Start such a checker
only on a committed head with a clean tree, the checked-out branch at that head. A procedure that mixes command and app
steps gets the running app as usual, and the checker runs its command steps in Bash.

Leave out the task, the brief's reasoning, the implementer's reply and any expected result; the procedure's expected
observations are the one allowed exception. Start a new checker for every procedure run, never resume one.
