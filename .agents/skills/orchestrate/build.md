# Build

Read this at [Round](SKILL.md#round) step 1, Build, to write the digest and the implementer brief, decide whether to resume or start fresh, and send the check request.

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

## When a check fails

If anything fails, pass the checker's report as written to the implementer that
[Resume or start fresh](#resume-or-start-fresh) calls for. When the failure shows the design or the brief was
wrong, settle it yourself and rewrite the brief. When the implementer
[steps up](../../../docs/engineering/orchestration.md#which-roles-step-up) a rung of
[the ladder](../../../docs/engineering/orchestration.md#the-ladder), its next run is at the new rung's effort.
Then start the next checker.
