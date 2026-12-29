---
applyTo: "**"
---

# Requirements and evidence review

Use `docs/requirements/README.md` as the shared governance authority and
`docs/requirements/templates/area.md` for format. Use `docs/requirements/README.md#evidence-ownership-and-traceability` for
evidence assessment.
Apply the following analyses when a change affects requirements or associated evidence; unrelated files do not
acquire requirement references merely because this instruction applies. Use existing Copilot review configuration;
do not create another trigger or automation. Findings are advisory; human PR review and merge are authoritative.

## Requirements changes

- Identify changes to accepted behavioral contracts using Git/PR history. Requirements merged into `main` are
  accepted regardless of implementation or evidence. Do not require manual approval or verification status fields.
- Assess coherent contracts, consumers, conditions, selectors, mode qualifiers, relevant success/failure outcomes,
  rationale, sources, and classifications. Flag unsupported regulatory claims; distinguish direct legal obligations
  from product decisions and client practices. Preserve explicitly approved scope and design constraints.
- Search active contracts for conflicts, duplicates, hidden cross-domain implications, missing prerequisites,
  and dependent obligations. Check structured hard dependencies for missing IDs, cycles, and deprecated targets.
  Several criteria, components, or evidence types alone do not require splitting or relocation.
- Check stable IDs across active and deprecated history, one contract per ID-only file, minimal frontmatter,
  and domain ownership. Templates allocate no IDs. The filesystem is the index; do not request README inventory
  entries. Respect the documented migration transition for unchanged legacy area documents.
- Assess high-level external Verification Plans, and normally revise them with changed criteria. Flag an added
  Observability section, as the guide's Operator needs section says. Identify existing
  evidence that may no longer support revised claims.
  Respect explicit human verification exceptions and their rationale; do not repeatedly report authorized omissions.
- Protect confidential partner/client identities under the guide's public-source rule, including identifying URLs,
  filenames, quotations, and abbreviations. Do not demand private source links or invent attribution.

For BDD references, check against the Conventions section of `.agents/skills/requirements-bdd-author/SKILL.md`: assertions
only from the cited claims, or from current `origin/main` requirements where a scenario still cites one; tags as
evidence; and `@partial` as scope rather than verification status. Do not demand complete BDD coverage or equate tag
removal with runtime verification.

## Evidence changes

When tests, manual procedures, policies, configuration assessments, runtime checks, or other associated evidence
change, inspect the artifact and the claim or requirement it cites in context. A new automated test cites the spec
claims it protects and no requirement, unless it names an open spec gap, as the Tests section of `.agents/planning.md`
and the `formal-specs` plugin's `spec-tests` skill say; never ask for a requirement ID in one.

- Determine which behavioral claims remain supported at the execution boundary and relevant conditions.
  An ID reference alone does not establish the entire contract.
- Inspect meaningful assertion and evaluation-condition changes for weakening/removal of established claims,
  new limitations, and removed references. A test moved from a requirement to the claims it protects has not lost its
  reference. Wording changes alone need not be semantic changes.
- Distinguish planned evidence from executed results and monitoring mechanisms from evidence of correct operation.
  Static/policy evidence can establish externally meaningful properties but need not establish deployed equivalence.
- Propose useful additional relationships for human approval; do not silently authorize inferred associations.
  Evidence outside the automated tests that is created for a requirement must reference its ID.
  Respect native evidence conventions and readability; do not demand independent acceptance-criterion IDs.

## Deprecation and review style

For deprecation, inspect explicit active dependents, implicit behavioral dependencies, and evidence referencing
the retired ID. Identify obligations needing revision or replacement; do not automatically alter or retire them.
Preserve historical content, ID, reason, and applicable replacement links under `deprecated/`. Never reuse IDs;
permanent deletion requires explicit human authorization.

Report specific actionable findings citing affected requirement IDs, locations, behavioral claims, consequences,
and suggested corrections. Distinguish confirmed defects/conflicts, possible semantic regressions, potential
coverage gaps, legitimate intentional changes, and unresolved human decisions. Missing implementation or evidence
is a legitimate gap. Do not invent policy, results, or stronger approval. Do not change the conventions of the
`pathable-engineering` plugin planning flows or issue workflows, or demand structural validators, RTMs, dashboards, or manually maintained evidence inventories.
