---
applyTo: "tests/bdd/**,**/*.feature"
---

# Requirements BDD review

Use the [requirements BDD review skill](../../.agents/skills/requirements-bdd-review/SKILL.md) and the
[Conventions](../../.agents/skills/requirements-bdd-author/SKILL.md#conventions) it links as the semantic and
traceability authority, and
[step guidance](../../tests/bdd/steps/README.md) for the owned application boundary.

- Read each changed scenario and its step implementations, following relevant shared helpers and callers.
  Apply the same review when only a step or helper changes. Flag hidden product assertions in steps or setup.
- A new scenario carries or inherits the tags of the spec claims it protects, such as `@SPEC-TENANT-002`, and no
  requirement tag, unless it names an open spec gap. Find each claim in the claim maps under `docs/spec/`.
- Existing scenarios may still carry lowercase requirement-ID tags such as `@preets-tenant-003`. Resolve them
  to the corresponding `PREETS-TENANT-003` entry in the current main-branch requirements, equivalent to
  `origin/main` locally. Identify the baseline revision. Do not use PR-only additions or stronger promises to
  justify assertions, even when this PR targets another branch. Retired requirements are historical references.
- Justify every product assertion through the cited claim, or through a still-cited requirement's meaning, conditions,
  criteria, or explicit design constraints. Current UI content, implementation choices, and technical incidentals do not
  create obligations. A successful or redirecting response alone does not prove tenant selection or justify asserting
  tenant-name presentation.
- Flag assertions outside the promise and observations that cannot establish the claimed slice. Ground suggestions to
  add assertions in claim or requirement IDs too. Flag desirable undocumented behavior separately as a gap for
  consideration; do not suggest inserting it into tests before its requirement is merged into main.
- Respect intermediate slices. Feature-level `@partial` means incomplete evidence for one or more referenced
  requirements; its description should name the established slice and remaining gaps. Scenarios still execute and
  must pass. Do not demand full requirement coverage, exhaustive matrices, or redundant permutations in the PR.
- Consult issues explicitly linked to the PR when accessible for slice context. Issue scope cannot expand the
  main-branch requirement. Report unavailable baseline or issue access as limitations without inventing approval,
  issue URLs, or slice intent. Missing optional issue context alone is not a defect.
- Suggest removing `@partial` when that feature's scenarios and step implementations establish the full applicable
  scope of all referenced requirements, including scenario-level IDs. Evidence elsewhere, closed issues, and passing
  partial scenarios do not establish feature completeness. Removal does not set register verification or prove execution.

Report actionable defects with claim or requirement IDs, locations, consequences, and bounded corrections. Separate
requirement gaps and evidence/access limitations.
