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

Leave `task` out of the comment reviewer's request: it compares comments with the code alone. Add `cheats: none` to the
test reviewer's.

UX reviewer and verifier: [their requests](verification.md#ux-reviewer-and-verifier-requests), sent only when
[Round](SKILL.md#round) step 2 lets the observers start.
Checker for orchestration guidance: [its request](verification.md#scenario-procedure).

## Blind readers

The coverage reviewer and the test reviewer check their own reading against a **blind reader**, an agent with no tools
that sees only the text the reviewer wrote. A reviewer cannot start one, so you do. A reply with a `blind pass:` block
is a stop, not a review: it closes nothing, and the review is done only when the reviewer has sent its findings block.
The coverage reviewer stops twice, the test reviewer once.

At each stop, start the agent named under `start` with the whole content of the file named under `prompt` as its prompt,
word for word and with nothing added, one new reader for each file. Then resume the same reviewer once with every
reader's reply, word for word. For the rest, follow the Stops for a blind reader section of the `formal-specs` plugin's
`skills/assess-spec/running-reviewers.md`. A stop may already carry a requirement problem or a claim problem: put it to
the person at once, and go on with the readers all the same.

A blind reader is not a role in the loop: it has no findings and no `core:` line. When one cannot be started, tell the
reviewer. Its review is then not done, which is the `subagent` stop.

## Cheats

The claim breaker plants a bug where a claim's code is built. Where it is not, it writes a **cheat**, code that breaks
the claim while its tests pass. When it reports a cheat that passed, wait for the test reviewer's findings block, then
resume the test reviewer with only the `cheats` field: for each cheat, the claim ID, the diff, and the case with its
input and what the code gave. Leave out what the claim breaker concluded. This is the one time a role gets another's
evidence.

- **Accepted:** answer the claim breaker's finding with a fix to the tests.
- **Rejected:** answer it with the test reviewer's reason as the justification.
- **A claim problem:** stop for the person (`claim-problem`).

## Clean loop

Repeat [Round](SKILL.md#round) steps 2 and 3 until no code, comment, formal-specs, security, architecture, UX or
verification finding is open as blocking, every scope finding is answered, every advisory finding is fixed or justified,
and every procedure check passed.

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
