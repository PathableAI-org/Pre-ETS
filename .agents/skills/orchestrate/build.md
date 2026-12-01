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
implementers' part in it.

Resume an implementer only if the tree is as it last saw it, apart from your commit of its own changes; otherwise start
a fresh one with the earlier work listed. Within that rule, resume the same implementer for follow-up on the same task,
including fixes for a checker's report and answers to its questions. Start a fresh one with a fresh brief when the task
changes, when a checker failure makes you rewrite the brief, when you step it up (never a resume of the one that gave
up), or after about three resumes, because each resume carries the whole earlier context.

## Check request

Pass these fields and nothing else to a new `checker`:

```text
branch: <checked-out branch>
base: <40-character base SHA, or none when the checker runs only a procedure>
extra: <commands the task adds, run after the chosen checks, in order; or none>
procedure: <optional: the task file's Procedure section, only when no verifier or UX reviewer runs it>
app: <optional: URL of the running head, with procedure>
tenant: <optional: springfield, with procedure>
credentials: <optional: verifier, with procedure>
```

The checker runs `pnpm check:task --base <base>` with each `extra` command as `--extra`. The command picks the checks
for the changed paths, runs all of them and prints the report the checker returns
([`scripts/task-checks/selection.ts`](../../../scripts/task-checks/selection.ts) says what it picks). You decide only
`extra` and the services. Put in `extra` `pnpm test:bdd:tags <tags>` for the scenarios the change affects and, when the verifier is
required, for the tags of the claims whose channel is requirements BDD, all in one command: separate BDD invocations
write the same report file and bypass the suite's own worker coordination. When `extra` has BDD tags, or a selected
check needs the services as its workspace's `AGENTS.md` says, bring up the services (`pre-ets-setup services`) before
that checker runs. Pass the checker's result for the claims' tags to the
verifier as `bdd results`.

Leave out the task, the brief's reasoning, the implementer's reply and any expected result; the procedure's expected
observations are the one allowed exception. Start a new checker for every
pass through the checks, and never resume one. Never pass the implementer's quick-check results.
