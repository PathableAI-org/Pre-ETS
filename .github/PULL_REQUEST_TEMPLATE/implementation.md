## Decisions for the reviewer

<!-- Required first section. Name the pull requests approved with this one, if any, then 3–5 bullets, each labeled
Tradeoff, Contract change, Accepted limitation, Beyond plan, Evidence substitution, or Outstanding manual check.
Every limitation, not established or blocked result, workaround, and pending manual check below must appear here.
With nothing to decide, write: None: conforms to the approved specification and plan, with no limitations.
Policy: docs/engineering/git-workflow.md#decisions-for-the-reviewer. -->

-

## Review objective

Implementation review. Approval means this increment matches the approved specification and engineering plan,
including its public contracts and evidence. Unapproved contract or acceptance changes belong in an earlier phase.

## Risk

<!-- One line per value: the final value, the classifier's floor from `pnpm classify`, and a reason for anything
above the floor. An R3 line names the irreversible change. Policy: docs/engineering/git-workflow.md#recording-and-changing-risk. -->

- Reversibility:
- Blast radius:
- Data:
- Regulatory:

## Authority

- Specification pull request:
- Engineering-plan pull request:
- Delivery issue:
- Implementation slice from `plan.md` (ID and position in the plan's slice order):

## Decision

- Behavior implemented:
- Contracts preserved or intentionally deferred:
- Evidence produced, with conditions and limitations:
- Visual review page, when the change alters what users see or how they interact (docs/engineering/git-workflow.md#visual-review):
- Counted files changed, and the reason if over about 20:

## Evidence

<!-- Fixed format, line for line: .agents/skills/orchestrate/pull-request.md, "Evidence section". The lead fills it from the final round. For a Spec Kit slice, name the approved limitation in `verification.md` or `plan.md` for each `not established` or `blocked` claim; commits after the verified SHA may only record `quickstart.md` execution results. -->

Risk: floors R? B? D?, required: <reviewers>
Checks: final `pnpm check:task` pass green on <short SHA>
Procedure: <verifier, UX reviewer or checker> <result>, or none
Reviews: <reviewers run>; <n> rounds
Reviewer cost: <role> R1 <tokens>, R2 <tokens>; <role> R1 <tokens>, or none
Check passes: <short SHA> <passes>, <short SHA> <passes>

| Reviewer | ID | Severity | Closure | Summary |
| -------- | -- | -------- | ------- | ------- |
|          |    |          |         |         |

Classifier:

<details>
<summary>pnpm classify</summary>

```json
```

</details>

Approved claims:

<!-- When the verifier ran, keep the next block. -->

Claims (when the verifier ran):

| Claim | Result | Evidence | Limits |
| ----- | ------ | -------- | ------ |
|       |        |          |        |

Telemetry rows:
Verified SHA:
Forbidden data observed:

Step-ups:
Lead edits:
Stops for the person:

Use `Closes #<issue>` only when this pull request satisfies the issue. Otherwise use `Contributes to #<issue>`.

## Validation

- [ ] Affected typecheck, lint, unit, property, and BDD commands, with results
- [ ] Manual or operational evidence, including what was not run
- [ ] Temporary probes and generated output are absent
- [ ] `tasks.md` and `quickstart.md` agree with the evidence actually collected
- [ ] Verifier required: instrumentation matches `contracts/telemetry.md`. Always: no durable test asserts telemetry

## Review notes

Discoveries that require a specification or plan correction:
