## Decisions for the reviewer

<!-- Required first section. 3–5 bullets, each labeled Tradeoff, Contract change, Accepted limitation, Beyond plan,
Evidence substitution, or Outstanding manual check. Every limitation, not established or blocked result,
workaround, and pending manual check below must appear here. With nothing to decide, write: None: conforms to the
approved contract, with no limitations. -->

-

## Review objective

One-pull-request change, usually a task run through the orchestration loop (.agents/skills/orchestrate/SKILL.md).
Approval means the change delivers the task's outcome inside its scope.

## Risk

<!-- One line per value: the final value, the classifier's floor from `pnpm classify`, and a reason for anything
above the floor. An R3 line names the irreversible change. -->

- Reversibility:
- Blast radius:
- Data:
- Regulatory:

## Scope

- Task file, pasted whole in a collapsed block (.agents/skills/orchestrate/task-file.md):

## Change

<!-- When the change alters what users see or how they interact, link a visual review page here. -->

## Evidence

<!-- Fixed format, line for line: .agents/skills/orchestrate/pull-request.md, "Evidence section". The lead fills it from the final round. -->

Risk: floors R? B? D?, required: <reviewers>
Specialists: <each profile `builders` and `reviewers` entry that applied, the path or `when` reason it matched, and who built the part; or none applied>
Test gate: <entries that applied>; <n> gate rounds; <each time it ran again after it was clear, and why>, or did not run: <reason>
Checks: final `pnpm check:task` pass green on <short SHA>
Procedure: <verifier, UX reviewer or checker> <result>, or none
Reviews: <reviewers run>; <n> rounds
Reviewer cost: <role> R1 <tokens>, R2 <tokens>; <role> R1 <tokens>, or none
Check passes: <short SHA> <passes>, <short SHA> <passes>
Carried forward: <commit short SHA> from <full-pass short SHA>: <checks carried forward>; ..., or none

| Reviewer | ID | Severity | Closure | Summary |
| -------- | -- | -------- | ------- | ------- |
|          |    |          |         |         |

Classifier:

<details>
<summary>pnpm classify</summary>

```json
```

</details>

Approved claims: in the task file, under Scope

<!-- When the verifier ran, keep the next block. -->

Claims (when the verifier ran):

| Claim | Result | Evidence | Limits |
| ----- | ------ | -------- | ------ |
|       |        |          |        |

Telemetry rows:
Verified SHA:
Forbidden data observed:

Test changes: <each deleted, skipped, loosened, moved or stricter check, with the person's answer or "decided without asking"; or none>
New dependencies: <each package added, why, and the person's answer or "decided without asking"; or none>
Step-ups:
Lead edits:
Stops for the person: <each stop as category: question → answer, changed what shipped: yes or no; a standing decision applied without asking has "standing decision <record URL>" before the question; or none>
Plan approval: <would self-merge yes, or would self-merge no (<n>: <reason>), then `; person changed: yes` or `; person changed: no` once the person answers>

<!-- One row per choice the lead decided without asking, or replace the table with "Decided without asking: none".
An item a person must also weigh appears under Decisions for the reviewer as well. -->

Decided without asking:

| Category | Decision | Reason | To reverse |
| -------- | -------- | ------ | ---------- |
|          |          |        |            |

Use `Closes #<issue>` for a child issue of a spec issue, or when this pull request satisfies the issue. Otherwise use
`Contributes to #<issue>`, as .agents/skills/orchestrate/SKILL.md (Commits and pull request text) says.

## Validation

- [ ] Repository checks from `AGENTS.md` "Before committing", with results, and what was not run
- [ ] Docs under `docs/` updated where current behavior changed
- [ ] Temporary probes and generated output are absent
