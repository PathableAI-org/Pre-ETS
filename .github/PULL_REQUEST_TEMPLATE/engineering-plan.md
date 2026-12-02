## Decisions for the reviewer

<!-- Required first section. Name the pull requests approved with this one, if any, then 3–5 bullets, each labeled
Tradeoff, Contract change, Accepted limitation, Beyond plan, Evidence substitution, or Outstanding manual check.
Every limitation, not established or blocked result, workaround, and pending manual check below must appear here.
With nothing to decide, write: None: conforms to the approved specification and plan, with no limitations.
Policy: docs/engineering/git-workflow.md#decisions-for-the-reviewer. -->

-

## Review objective

Engineering-plan review. Approval means the proposed module boundaries, public contracts, verification telemetry,
and implementation slices are an appropriate way to satisfy the approved specification. This pull request does not redefine acceptance criteria.

## Risk

<!-- One line per value: the final value, the classifier's floor from `pnpm classify`, and a reason for anything
above the floor. An R3 line names the irreversible change. Policy: docs/engineering/git-workflow.md#recording-and-changing-risk. -->

- Reversibility:
- Blast radius:
- Data:
- Regulatory:

## Authority

- Specification pull request:
- Delivery issue:
- Approved `spec.md` and `verification.md`:

## Decision

- Modules introduced, extended, subdivided, extracted, or promoted, and why:
- Public contracts and error ownership:
- Evidence at each module boundary:
- Telemetry added for verification, and facts deliberately not emitted (or none needed):
- Implementation slices, with estimated counted files and the claims each advances:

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

- [ ] `contracts/modules.md` covers every affected public module
- [ ] Proposed external APIs were checked against installed declarations
- [ ] When a claim uses a telemetry channel, `contracts/telemetry.md` covers every telemetry-channel observation and emits no forbidden data class
- [ ] Every claim part and `quickstart.md` procedure section is assigned to a slice whose head can run it
- [ ] Each implementation slice is one decision, vertical, and within the size rule (about 10 counted files, about 20 at most) or says why
- [ ] `quickstart.md` records the planned execution mapping, not executed results
- [ ] Local formatting check, or the reason it was not run

## Review notes

Technical choices left open, and any discovery that belongs back in the specification:
