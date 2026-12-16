# Durable requirements

A requirement is a durable, normative behavioral contract describing what the system is expected to do.
It describes desired behavior, independently of current implementation, evidence, or deployment.
An accepted requirement may be entirely unimplemented and unsupported by evidence.

## Authority and history

Git and pull requests govern approval: requirements proposed in a PR are proposals; requirements merged
into `main` are accepted. Change accepted contracts through subsequent PRs. Human PR review and merge
remain authoritative; agent and Copilot findings are advisory. The pull request that changes a requirement holds
the story of that change: who decided, when, what was weighed and what changed. The requirement holds none of it.
Do not maintain approval, implementation,
or verification status fields, including `proposed`, `accepted`, `verified`, `partial`, or `unverified`.
Evidence relationships and execution results may eventually yield derived verification views without
manual requirement-file updates. No such tooling is introduced here.

Retire a requirement by moving it to `deprecated/`, preserving its ID and historical content. Record the
reason and replacement requirement IDs when applicable; replacements should link back to the retired ID.
Exclude deprecated files from ordinary active discovery, but include them for history, ID uniqueness,
supersession, and dependency review. Never reuse an ID. Agents may propose deprecation; only humans may
explicitly authorize permanent deletion of requirement files.

## Organization and discovery

Use one requirement per Markdown file, grouped into domain or capability directories:

```text
docs/requirements/
├── README.md
├── tenant/
│   └── PREETS-TENANT-003.md
├── session/
│   └── PREETS-SESSION-001.md
├── security/
│   └── PREETS-SECURITY-001.md
└── deprecated/
    └── tenant/
        └── PREETS-TENANT-001.md
```

The filesystem is the authoritative index. This guide does not maintain a synchronized requirement list.
Search the entire active tree before assuming the owning domain; exclude `templates/`, governance guides,
and `deprecated/` from active-contract discovery. Search active and deprecated contracts before allocating
IDs in the form `PREETS-AREA-NNN`. Preserve established uppercase area tokens and allocate sequentially
starting at `001`, after the area's highest allocated number. The `OPS` token is
[reserved for operations expectations](../../.agents/planning.md#operations). Templates allocate no IDs.
Use ID-only filenames. Preserve IDs across moves and refinements of the same contract.

Place an obligation in the domain that owns it. Cross-cutting obligations may belong in `security/`;
an end-to-end workflow may itself be a meaningful commitment. A coherent contract may include success,
unknown-input, and configuration-failure outcomes. Split only when obligations can reasonably be adopted,
revised, or retired independently. Multiple acceptance criteria, evidence types, components, or technical
boundaries alone do not justify splitting. A distinct obligation receives a new ID.

Optional frontmatter `dependencies` lists requirement IDs that are hard prerequisites, including across
domains. Related behavior, replacement links, and unresolved product questions are not automatically hard
dependencies. Check missing prerequisites, cycles, and dependencies on deprecated requirements. Cross-domain
implications and potential duplication require review, not automatic splitting or relocation.

## Requirement format

Use the [requirement template](templates/area.md), retained at its existing path for compatibility.
Minimal YAML frontmatter contains `id`, a list of `classifications`, and optional `dependencies`:

```yaml
---
id: PREETS-TENANT-003
classifications:
  - Functional
  - Security
dependencies:
  - PREETS-TENANT-004
---
```

This example illustrates syntax, not a decision to establish a dependency. Keep substantive content in Markdown:
a human-readable title, Description, Rationale, Acceptance criteria and Verification Plan, plus an optional Sources
section, each holding what the `formal-specs` plugin's `requirement-writing` skill sets out in its format. Do not duplicate Git-derived
information in metadata. Acceptance criteria need no independent stable IDs; the requirement is the durable
traceability unit.

A requirement may add only these optional sections:

- **Owner / responsible boundary:** the role or boundary responsible for the contract, as the first section under
  the title.
- **Design constraints:** a design choice a person explicitly approved, saying so. Preserve approved design choices;
  do not infer constraints from incidental code.
- **Open questions:** unresolved decisions or source conflicts.
- **Related requirements:** links to related contracts that are not hard prerequisites, including the retired
  requirement this one replaces.
- **Shared context:** a link to the [`context/`](context/) file whose scope, shared limits and verification context
  apply. A context file never holds an obligation, a condition or an exception of the contract.

A requirement has no Delivery references or Implementation dependencies section: spec and child issues own their
links to requirements, and sequencing belongs to the `pathable-engineering` plugin's planning flows. It has no
Observability section either, as [Operator needs](#operator-needs) says. A retired requirement in `deprecated/` adds
its deprecation reason and replacements, and keeps its historical content, as [Authority and history](#authority-and-history)
says.

Classifications describe the nature of the obligation and may include Functional, Security, Regulatory,
Contractual, and Product. The Description and the acceptance criteria state the whole contract: every obligation,
condition and exception. None appears only in Sources or only in a shared context file.

The Rationale says why the obligation exists and what a failure means to its consumer. When a regulation is involved,
it says whether the obligation is a direct regulatory duty, a product decision informed by the regulation, or a client
practice that is not necessarily a legal obligation.

Sources is optional and holds only links a reader needs: an architecture decision record, a regulation, or further
reading. Leave it out when there is none. A requirement classified Regulatory, or whose obligation is a direct
regulatory duty, links its regulation; naming HIPAA, FERPA, or WIOA with a link may suffice, so do not demand detailed
CFR citations or legal interpretation documents. Sources never holds the history of a decision, which stays in the
pull request, nor the reason, which is the Rationale. Never invent legal authority, a source, an approval, or an
attribution.

## Writing rules

Write and review each requirement with the `formal-specs` plugin's `requirement-writing` skill, which owns the writing
rules and the review checklist. These three of them apply to every Pre-ETS requirement:

- **No test seams.** A requirement never names a [test seam](../../GLOSSARY.md), its path or its switch, as the
  `pathable-engineering` plugin's `plan-verification` skill defines one in its `test-seams.md` reference. A criterion
  names the outcome; the seam is only how a test reaches it for now.
- **No implementation.** A requirement names no tables, endpoints, libraries, metric or setting names, or test steps.
  The one exception is a design constraint a person explicitly approved, under Design constraints.
- **Rule patterns.** Write and review the Description and each acceptance criterion with the `formal-specs` plugin's
  `rule-writing` skill. Criteria stay outcome statements: apply its checks, not its "must" and "only" keywords. A
  criterion embeds no threshold value or unnamed condition: name each as a term and record it in the
  [glossary](../../GLOSSARY.md). A criterion with several conditions lists them under "the following" with a threshold,
  such as any, all or exactly one.

## Public-source attribution

Use relative links for repository documents and full URLs for external ones, and name the relevant section where
useful. Public artifacts and GitHub titles/bodies must never name a specific partner or client, including
names, abbreviations, identifying filenames, link labels, URLs, examples, and quotations. Use generic attribution
such as “source provider” or “client-supplied form,” preserving non-identifying titles, sections, dates, limitations,
and decision boundaries. Keep identifying references outside the public repository and describe the access
limitation. Do not invent sanitized URLs or claim a reviewed source was unavailable. If a source cannot be
accessed, preserve its attribution and explain the limitation; supplied material can still support a draft.
Keep credentials and sensitive client data out of requirements.

## Operator needs

A requirement states what users, API clients, and auditors rely on. What operators, on-call, or a developer
deploying or setting up the system must detect, distinguish, measure, or do is an operations expectation that
serves the requirement, never a section of it. The [planning file](../../.agents/planning.md#operations) owns
the Pre-ETS rules for expectations. A duty that answers to an auditor or regulator stays a
requirement even when operators carry it out.

A requirement has no Observability section. The operator obligations that requirements once held in one are now
operations expectations; do not add the section to a new or changed requirement.

## Verification plans

Each requirement owns a high-level plan for expected external evidence. Describe what must be demonstrated,
the evidence category, its intended claim, known limitations or assumptions, and unresolved verification questions.
Appropriate categories include application Gherkin/BDD, manual procedures, runtime observability and alert
validation, static analysis of externally meaningful properties, policy-as-code, infrastructure configuration
assessments, and deployed-environment checks. The distinction is externally meaningful claims, not static versus
dynamic or automated versus manual evidence. Do not prescribe unit tests, property tests, internal module strategies,
test steps, functions, generators, or detailed implementation instructions. Engineering testing guidance owns those.

A plan may reference a manual document or describe one to create, or summarize a Gherkin feature's purpose without
writing scenarios. Name known limits without exhaustive speculative gaps: a Terraform policy check, for example,
does not necessarily prove the deployed environment matches configuration.
When criteria change, normally revise the plan in the same PR and identify existing evidence that
may no longer support the contract.

A human may explicitly decide a plan is unnecessary or premature. Record the exception and human-provided reason:

```markdown
## Verification Plan

Omitted by explicit maintainer decision.

Reason: [Human-provided rationale]
```

Do not invent a justification or enforce an agent-defined test of triviality. Respect documented human exceptions,
including during revision and review. Omission establishes neither implementation nor verification.

## Evidence ownership and traceability

Evidence artifacts own their relationships to requirement IDs. Requirements describe expected evidence; do not
maintain a synchronized inventory of implemented tests or execution results in them. Evidence intentionally
created to verify a requirement must reference its ID; other evidence may do so when appropriate. Not every test
needs a requirement reference. New relationships require human approval before becoming authoritative. Agents may
propose incidental relationships in a PR for human review, but must not silently authorize inferred relationships.

Respect native conventions: Cucumber tags, readable Vitest descriptions or adjacent metadata, manual prose about
claims and limits, and policy-system conventions may differ. Readability takes priority over uniform annotations.
An ID reference alone does not establish an entire requirement. Assess supported claims, execution boundaries,
conditions, results where applicable, limitations, and remaining unsupported outcomes. Distinguish planned from
executed evidence, and installed monitoring from evidence that it functions correctly. Use the shared
`review-evidence` skill when assessing claims. Do not invent results.

Module and integration tests written as evidence for a requirement name its ID in the enclosing `describe` title,
after the readable name: `describe("SessionService tenant admission [PREETS-SESSION-005]", ...)`. List every ID the
block's tests collectively support. The reference records which requirement the evidence serves; it does not claim
the block establishes that whole requirement, and the evidence remains bounded by its boundary and doubles. Tests
that protect internal or tooling expectations need no reference.

For BDD evidence, including its main-branch source rule, requirement-ID tags, and `@partial`, follow the
[requirements BDD conventions](../../.agents/skills/requirements-bdd-author/SKILL.md#conventions).

## Authoring and review

The repository-local [author skill](../../.agents/skills/requirements-author/SKILL.md) supports interactive
requirements development; the [review skill](../../.agents/skills/requirements-review/SKILL.md) independently
assesses contracts and evidence implications. Inspect existing contracts and relevant engineering guidance first.
Stop for human decisions on conflicts with accepted requirements, material ambiguity, failure policy, scope,
conditions, or changes to established obligations. Resolve minor editorial ambiguity directly. Finalize once the
contract is sufficiently clear; surface non-blocking uncertainty without endless speculative questioning.

Explain material changes to the contract, dependents, the operations expectations that serve it, verification,
existing evidence, and other domains before editing an existing requirement. Group logically dependent changes in
a PR; do not bundle unrelated changes just because they share a domain. Missing implementation or evidence is a legitimate gap, not a defect in
a clear contract.

## Transition and scope

Existing contracts have been migrated to ID-named files. `context/` holds shared scope, limits and verification
context, not independent requirements; exclude it alongside templates and governance documents from active-contract discovery.
New operational observability obligations were deliberately excluded from this migration by maintainer direction. The Observability sections it kept have since been removed, and the operator obligations
they held moved into operations expectations, as [Operator needs](#operator-needs) describes.

Assess structure, IDs, dependencies, and organization through human review assisted by agents. Do not introduce
structural CI validators, lint scripts, schemas, indexes, RTMs, evidence adapters, result aggregation, verification
dashboards, or review triggers. This governance does not change the plugin planning flows or issue workflows.
