# Review

Read this at [Round](SKILL.md#round) step 2 to build each reviewer request, and at step 3 to decide when the loop is clean.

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

UX reviewer and verifier: [their requests](verification.md#ux-reviewer-and-verifier-requests).
Checker for orchestration guidance: [its request](verification.md#scenario-procedure).

## Clean loop

Repeat [Round](SKILL.md#round) steps 2 and 3 until no code, security, architecture, UX or verification finding is
open as blocking, every scope finding is answered, every advisory finding is fixed or justified, the latest
verification reply, when required, reports every claim established (with `approved-items: source`, every assigned claim part, or a result its approved limitation covers, as [Verification by risk](../../../docs/engineering/verification-harness.md#verification-by-risk) sets) and every approved telemetry row `present`, and
every procedure check passed. A telemetry row reported `missing` or `violated` is a blocking verification finding. A procedure
checker's failure goes through step 1 like any check failure (fix, the check step and a fresh procedure checker, then a
review round on the fix commits). The loop is clean only when every scenario of the
[scenario procedure](verification.md#scenario-procedure) passed too, when it ran. A failed scenario is handled like a failed procedure step
(fix through step 1, the check step and a fresh scenario checker, then a review round on the fix commits). A task that
changes a rule on purpose changes that scenario's expected answer in
[`orchestration-scenarios.md`](../../../docs/engineering/orchestration-scenarios.md) in the same pull request; never
change an expected answer to make a scenario pass when the rule was not meant to change. An advisory fix committed under [Round](SKILL.md#round) step 3 counts as fixed without
a new round. A blocking finding, fixed or justified, goes back to the reviewer that raised it as that
step sets, and is closed only when that reviewer reports it closed.
