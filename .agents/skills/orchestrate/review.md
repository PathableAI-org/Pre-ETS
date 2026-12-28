# Review

Read this at [Round](SKILL.md#round) step 2 to build each reviewer request, and at step 3 to decide when the loop is clean.

## Requests

Pass these fields and nothing else to each reviewer. Reviewers read the local commits (`git diff <base>...<head>`);
nothing has been pushed. Pass full SHAs from `git rev-parse`.

Code reviewer, scope reviewer, comment reviewer, [formal-specs reviewers](SKILL.md#subagents), security reviewer and
architecture reviewer:

```text
base: <40-character base SHA>
head: <40-character local head SHA>
round: <n>
previous: <its own earlier findings with your answers, or none>
since: <40-character SHA it reviewed last round, or none>
task: <absolute path to the task file>
```

Add `approvals` to the code reviewer's, filled as the Requests section of the shared skill's `review.md` says, and
`cheats: none` to the test reviewer's. Add `earlier-tests` to the claim breaker's: the copy of the cleared tests when
the [test gate](#test-gate-requests) ran and `since` is `none`, and `none` otherwise. Add `stated-claims` to both, in
the test gate too, filled as the Stated claims section of the shared skill's `review.md` says.

UX reviewer and verifier: [their requests](verification.md#ux-reviewer-and-verifier-requests), sent only when
[Round](SKILL.md#round) step 2 lets the observers start.
Checker for orchestration guidance: [its request](verification.md#scenario-procedure).

## Test gate requests

In the [test gate](SKILL.md#round) the test reviewer and the claim breaker get the requests above, changed as the Gate
round section of the shared skill's `test-gate.md` says. [Blind readers](#blind-readers) and [Cheats](#cheats) apply in
the gate too, and step 4 of that section says when a cheat stops blocking there.

## Blind readers

The coverage reviewer and the test reviewer check their own reading against a **blind reader**, an agent with no tools
that sees only the text the reviewer wrote. A reviewer cannot start one, so it asks you with a stop reply, a
`blind pass:` block. Do what the block says, line by line, as the Stop replies section of the shared skill's `review.md`
sets, which also says when a review is finished. The reader's prompt is the named file's whole content, word for word and
with nothing added, and the reviewer gets the reader's reply word for word. When a reader cannot be started, tell the
reviewer: its review is then not done, and that section says what follows. A stop may already carry a requirement problem
or a claim problem: put it to the person at once, and go on with the readers all the same.

## Cheats

The claim breaker plants a bug where a claim's code is built. Where it is not, it writes a **cheat**, code that breaks
the claim while its tests pass. Pass a cheat it reports to the test reviewer under `cheats`, as the Evidence for another
reviewer section of the shared skill's `review.md` says: only the claim ID or the stated claim's words, the diff and the
case, in the form the Cheats section of `formal-specs`' `agents/test-reviewer.md` sets. Then answer the claim breaker's
finding by both agents' views:

- **Accepted, and both call it likely:** a fix to the tests.
- **Accepted, and either calls it not likely:** a reported-only gap, as the `formal-specs` plugin's `claim-coverage`
  skill defines it. Add the case, or give the reason as the justification; the person is not asked.
- **Rejected:** the test reviewer's reason as the justification.
- **A claim problem:** stop for the person (`claim-problem`).

## Clean loop

Repeat [Round](SKILL.md#round) steps 2 and 3 until every review but the verifier's is finished, no code, comment,
formal-specs, security, architecture, UX or verification finding is open as blocking, every scope finding is answered,
every advisory finding is fixed or justified, and every procedure check passed.

The verifier does not gate the push: it may report after it, while CI runs, as [Round](SKILL.md#round) step 4 allows,
and its latest reply gates the hand-off at step 6, the request for the person's approval, instead. That reply passes
when it is on the pull request's head, or on the verified head that an `evidence-only-commit` follows as [Task
properties](task-file.md#task-properties) sets, and reports every claim established (with `approved-items: source`,
every assigned claim part, or a result its approved limitation covers, as [Process by risk](risk.md#process-by-risk)
sets) and every approved telemetry row `present`. Any other result is a blocking verification finding, fixed through
[Round](SKILL.md#round) steps 1 to 3 and pushed as step 5 sets. A procedure checker's failure goes through step 1 like
any check failure (fix, the check step, a review round on the fix commits, then a fresh procedure checker on the new
head once that round leaves no blocking code, comment, formal-specs, security or architecture finding open). A fix after
a verifier or UX reviewer finding takes, in that order, any review round [Round](SKILL.md#round) step 3 sets for the fix
commits and then that observer again on the new head, once step 3 lets it, re-establishing only what the change since it
last observed could affect. The loop is clean only when every scenario of the [scenario
procedure](verification.md#scenario-procedure) passed too, when it ran. A failed scenario is handled like a failed
procedure step, as above. A task that changes a rule on purpose changes that scenario's expected answer in
[`scenarios.md`](scenarios.md) in the same pull request; never change an expected answer to make a scenario pass when
the rule was not meant to change. An advisory fix committed under [Round](SKILL.md#round) step 3 counts as fixed without
a new round. A blocking finding, fixed or justified, goes back to the reviewer that raised it as that step sets, and is
closed only when that reviewer reports it closed.
