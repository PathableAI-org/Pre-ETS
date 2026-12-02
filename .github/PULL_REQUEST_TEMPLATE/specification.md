## Decisions for the reviewer

<!-- Required first section. Name the pull requests approved with this one, if any, then 3–5 bullets, each labeled
Tradeoff, Contract change, Accepted limitation, Beyond plan, Evidence substitution, or Outstanding manual check.
Every limitation, not established or blocked result, workaround, and pending manual check below must appear here.
With nothing to decide, write: None: conforms to the approved specification and plan, with no limitations.
Policy: docs/engineering/git-workflow.md#decisions-for-the-reviewer. -->

-

## Review objective

Specification review for one delivery issue. Approval means the feature's expectations and verification obligations
are defined. This pull request does not decide module boundaries or public types.

## Risk

<!-- One line per value: the final value, the classifier's floor from `pnpm classify`, and a reason for anything
above the floor. An R3 line names the irreversible change. Policy: docs/engineering/git-workflow.md#recording-and-changing-risk. -->

- Reversibility:
- Blast radius:
- Data:
- Regulatory:

## Authority

- Delivery issue:
- Accepted requirements and criteria:
- Reviewed delivery plan and slice:

This pull request does not change requirements or the delivery plan.

## Scope

- In scope:
- Out of scope and deferred work:

Contributes to #<issue>. This pull request does not close the issue.

## Evidence

<!-- Fixed format, line for line: .agents/skills/orchestrate/pull-request.md, "Evidence section". The lead fills it from the final round. -->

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

## Validation

- [ ] Specification checklist is complete
- [ ] `verification.md` maps claims to planned automated, manual, and operational evidence
- [ ] Each claim names the observation that distinguishes it and the evidence channel for that observation
- [ ] Planned evidence is labeled as planned
- [ ] Local formatting check, or the reason it was not run

## Review notes

Material ambiguities and decisions that still belong to the requirements or delivery workflow:
