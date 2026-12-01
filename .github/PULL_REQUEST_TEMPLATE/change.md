## Decisions for the reviewer

<!-- Required first section. 3–5 bullets, each labeled Tradeoff, Contract change, Accepted limitation, Beyond plan,
Evidence substitution, or Outstanding manual check. Every limitation, not established or blocked result,
workaround, and pending manual check below must appear here. With nothing to decide, write: None: conforms to the
approved contract, with no limitations. Policy: docs/engineering/git-workflow.md, "Decisions for the reviewer". -->

-

## Review objective

One-pull-request change, usually a task run through the orchestration loop (docs/engineering/orchestration.md).
Approval means the change delivers the task's outcome inside its scope. Open stacks use their phase templates.

## Risk

<!-- One line per value: the final value, the classifier's floor from `pnpm classify`, and a reason for anything
above the floor. An R3 line names the irreversible change. Policy: docs/engineering/git-workflow.md, "Risk". -->

- Reversibility:
- Blast radius:
- Data:
- Regulatory:

## Scope

- Why a stack does not apply:
- Task (delivery issue, part of one, or quoted text) and its requirement IDs:

## Change

<!-- When the change alters what users see or how they interact, link a visual review page here. Policy:
docs/engineering/git-workflow.md, "Visual review". -->

## Evidence

<!-- Fixed format, line for line: docs/engineering/orchestration.md, "Evidence section". The lead fills it from the final round. For one-pull-request work outside the loop under the legacy rules: a fix or no-behavior change that needs no verifier replaces the loop lines with the tests that cover the change; a verifier-required fix keeps its numbered claims V-001, V-002, and so on, each with its observation and evidence channel, as docs/engineering/verification-harness.md "Verification by risk" requires, in the Claims table below. -->

Risk: floors R? B? D?, required: <reviewers>
Checker: final pass green on <short SHA>
Procedure: <verifier, UX reviewer or checker> <result>, or not a feature
Reviews: <reviewers run>; <n> rounds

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

- [ ] Repository checks from `AGENTS.md` "Before committing", with results, and what was not run
- [ ] Docs under `docs/` updated where current behavior changed
- [ ] Temporary probes and generated output are absent
