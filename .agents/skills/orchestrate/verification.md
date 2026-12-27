# Verification and UX review

Read this at [Round](SKILL.md#round) step 2 when the verifier or the UX reviewer is required, or a procedure falls to
a checker (including the [scenario procedure](#scenario-procedure) when the classifier lists `checker` for orchestration
guidance), and Round step 2 lets the observers start.

## UX reviewer and verifier requests

UX reviewer. Unlike every other reviewer, it is not sent `task`, on purpose: it judges the flows blind first, and
`procedure` and `flows` carry the parts of the task file it needs.

```text
base: <40-character base SHA>
head: <40-character local head SHA>
round: <n>
previous: <its own earlier findings with your answers, or none>
since: <40-character SHA it observed last, or none>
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
since: <40-character SHA it observed last, or none>
task: <absolute path to the task file>
claims: <the task file's Claims section, copied as written>
app: <URL of the running head>
tenant: <its tracked realm tenant alias>
credentials: <its tracked realm user>
run instructions changed: <what, or none>
bdd results: <the check step's result for the claims' BDD tags, or none>
check report: <the head SHA, then the reply of the check-report checker on that head, word for word; or none>
```

## Check report for the verifier

You run the check step yourself, so your own `pnpm check:task` report is never the verifier's `check report`, which
takes only a checker subagent's reply; `bdd results` stays your check step's result for the claims' BDD tags. Before
you start the verifier on a head, start a fresh `pathable-engineering:checker` on that committed head with a clean tree, with exactly these check request fields:

```text
branch: <checked-out branch>
checks: <the `pnpm check:task --base <base SHA>` command, with the same `--extra` commands, that your check step ran on this tree>
stages: none
red on base: not applicable: the check-report pass reruns a check step that already passed on this tree
```

Check that its reply ends with `core: role-checker`, as [Subagents](SKILL.md#subagents) says for a core role. Pass the
reply, after the head SHA, as the verifier's `check report`; pass `none` when no such reply covers the verifier's head.
A check it reports failed is a check failure, handled as [When a check fails](check-fails.md). The verifier cites
the report as its [addendum](../../roles/verifier.md#work) sets.

## Running the head

- once [Round](SKILL.md#round) step 2 lets the observers start, and not before: when the `verifier` or the
  `ux-reviewer` is required, or a procedure with app steps falls to a checker, bring up the services
  (`pre-ets-setup services`) and start one instance of the committed head from a detached worktree in the background,
  with the settings in [the verification harness's Environment](../../verification-harness.md#environment),
  which owns the instance's UUID, the host-mode tenants and users and the base instance for `walk base`. The verifier and the
  UX reviewer observe that one instance in parallel, attributing evidence as
  [Observation](../../verification-harness.md#observation) sets out. Only you run the app during
  reviews.
- keep the instance running after the push until the verifier replies on that head, since the verifier may still be
  observing it while CI runs, as [Round](SKILL.md#round) step 4 allows; stop it then, or start it again on a new head.
- after a fix on a head an observer has observed, start it again on the new head only once any review round of the fix
  commits leaves no blocking code, comment, formal-specs, security or architecture finding open, as
  [Round](SKILL.md#round) step 3 sets. The verifier and the UX reviewer get `since` at the head they observed last and
  re-establish only what the change since could affect; a procedure checker gets its usual request and runs the whole
  procedure again.
- the task file's Procedure is run by the verifier when required and walked by the UX reviewer for frontend UI.
  Otherwise start a `checker` with `procedure`, `app` (URL), `tenant` and `credentials` against that instance; it runs
  only the procedure; the feature's BDD and module tests run in step 1's checks, as `pnpm test:bdd` starts its own
  app.
- when a `checker` runs it, a procedure whose steps are all commands brings up no services and no app: start the
  `checker` with `app`, `tenant` and `credentials` set to `none`, on the committed head with a clean tree.

## Scenario procedure

When `checker` is in the classifier's `required` list with an `orchestration guidance` reason, start a fresh `checker`
on the committed head with a clean tree, with exactly these procedure request fields:

```text
branch: <checked-out branch>
procedure: the scenario procedure in .agents/skills/orchestrate/scenarios.md, every scenario
app: none
tenant: none
credentials: none
```

This checker is separate from any checker that runs the task file's own Procedure. It brings up no services and no app.
Check each whole quote in its reply yourself at the head, the same way the
[scenario procedure](scenarios.md#how-a-checker-answers) does, before
accepting a passed scenario.
