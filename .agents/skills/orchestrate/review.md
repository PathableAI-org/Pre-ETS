# Review

Read this at [Round](SKILL.md#round) step 2, Review round, to build each reviewer request and run the head, and at step 3, Answer, to decide when the loop is clean.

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

## Running the head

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

## Clean loop

Repeat [Round](SKILL.md#round) steps 2 and 3 until no code, security, architecture, UX or verification finding is
open as blocking, every scope finding is answered, every advisory finding is fixed or justified, the latest
verification reply, when required, reports every claim established (with `approved-items: source`, every assigned claim part, or a result its approved limitation covers, as [Verification by risk](../../../docs/engineering/verification-harness.md#verification-by-risk) sets) and every approved telemetry row `present`, and
every procedure check passed. A telemetry row reported `missing` or `violated` is a blocking verification finding. A procedure
checker's failure goes through step 1 like any checker failure (fix, fresh checker, then a review round on the fix
commits).
