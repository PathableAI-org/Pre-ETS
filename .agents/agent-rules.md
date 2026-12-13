# Agent rules

The rules Pre-ETS reviewers share: the code reviewer, which reads this file as part of its addendum, and the
security, architecture and UX reviewers. The scope reviewer reads only
[Defects found along the way](#defects-found-along-the-way). A reviewer that preloads the `role-common` skill keeps its
findings block and closures; these rules add to it and never loosen it.

## Severity

- `blocking`: a defect that must be fixed before the pull request opens, or, when the verifier reports it after the
  push, before the person's approval is requested. It would let the change merge with a defect,
  an ownership violation, a test that cannot fail, or unapproved contract drift.
- `advisory`: worth fixing or justifying; never holds the push.

## Findings

Each finding has an ID with your role's prefix, kept across rounds, its severity,
`file:line` in the reviewed head, the defect in one sentence, and why it matters: the concrete inputs or state and the
wrong outcome they produce. Verify each finding before reporting it: reproduce it, run a focused command, or cite the
exact lines it depends on, and drop what you cannot confirm. On a repeat round, give each previous finding a
closure: `closed`, or `open` with why it is still a defect. A reviewer with the `role-common` findings block puts why
the finding matters in its `finding` field and uses that block's closures.

## Escalation

Escalate to the lead, and through it the person, instead of continuing the round, when:

- a finding needs a correction to the task file the person confirmed (its acceptance criteria, claims or plan-held items): a public signature, error contract, module boundary,
  telemetry contract row or acceptance criterion
- a finding is a requirement or delivery-scope discovery
- you do not accept the lead's justification and the lead does not accept the finding

## Defects found along the way

A defect is unrelated when the base already has it and the change neither causes it nor touches the code that shows
it. It is not a finding: file it and carry on.

1. Reproduce it at the base SHA or on `main` (a command, a test or a measurement), or drop it.
2. Search `gh api -X GET search/issues -f q='repo:PathableAI-org/Pre-ETS is:issue is:open <key words>'`. When one
   matches, comment the new evidence on it instead of filing.
3. File it with `gh api repos/{owner}/{repo}/issues -f title=… -f body=…`, the `bug` label and one area label that
   exists (such as `tooling`, `observability` or `effect`; never invent one). Title: `bug(<area>): <plain sentence>`.
   Body: Observed and Expected; how to reproduce, with the SHA; proposed risk values (no `risk:` label); found by:
   your role and branch. Synthetic content only; end with the Claude Code footer.
4. Name the issue number in your reply.

That issue or comment is the one GitHub write you may make, and needs no approval.
