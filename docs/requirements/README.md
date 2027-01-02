# Durable requirements

A requirement is a durable, normative behavioral contract describing what the system is expected to do.
It describes desired behavior, independently of current implementation, evidence, or deployment.
An accepted requirement may be entirely unimplemented and unsupported by evidence.

## Authority and history

Git and pull requests govern approval: requirements proposed in a PR are proposals; requirements merged
into `main` are accepted. Change accepted contracts through subsequent PRs. Human PR review and merge
remain authoritative; agent and Copilot findings are advisory. The pull request that changes a requirement holds
the story of that change; the requirement holds none of it. Do not maintain approval, implementation, or verification
status fields, including `proposed`, `accepted`, `verified`, `partial`, or `unverified`.
Evidence relationships and execution results may eventually yield derived verification views without
manual requirement-file updates. No such tooling is introduced here.

Retire a requirement by moving it to `deprecated/`, preserving its ID and historical content. Record the
reason and replacement requirement IDs when applicable. A replacement does not link back to the retired ID: this
guide departs there from the `requirements` plugin's `requirement-writing` lifecycle, and wins for this repository.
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
domains. Related behavior and unresolved product questions are not automatically hard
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
a human-readable title, Description, Rationale and Acceptance criteria, plus the optional Definitions, Sources
and Open questions sections, each holding what the `requirements` plugin's `requirement-writing` skill sets out in its
format. Do not duplicate Git-derived
information in metadata. Acceptance criteria need no independent stable IDs; the requirement is the durable
traceability unit.

Beyond those and the extra fields and sections its classification has in the [planning
file](../../.agents/planning.md#requirements), a requirement may add only these optional sections, each when a person
approves its content:

- **Owner / responsible boundary:** the role or boundary responsible for the contract.
- **Design constraints:** a design choice a person explicitly approved, saying so. Preserve approved design choices;
  do not infer constraints from incidental code.

A requirement has no Delivery references or Implementation dependencies section: epics and child issues own their
links to requirements, and sequencing belongs to the `pathable-engineering` plugin's planning flows. It has no
Observability section either, as [Operator needs](#operator-needs) says, and no Verification Plan section: how a
contract will be verified is not part of it. A retired requirement in `deprecated/` adds
its deprecation reason and replacements, and keeps its historical content, as [Authority and history](#authority-and-history)
says.

Classifications describe the nature of the obligation; the [planning file](../../.agents/planning.md#requirements) lists
the allowed ones and who relies on each. The `requirement-writing` skill's Sections and its `sources.md` own what each
section holds: the acceptance criteria state every obligation, condition and exception, the Description says briefly who
relies on the contract and what they get, Definitions holds the named terms and limits that only this requirement uses,
the Rationale holds the reason, and Sources holds only links. The history of a decision stays in the pull request, as
[Authority and history](#authority-and-history) says.

Many accepted requirements and expectations still state rules in their Description. Those rules stay part of the
contract until a change to that file moves them, as Rules in an accepted Description in the skill's
`ids-and-lifecycle.md` says: a person approves the list of moved and dropped rules before the file is edited.

## Writing rules

Write and review each requirement with the `requirements` plugin's `requirement-writing` skill, which owns the writing
rules and the review checklist. These three of them apply to every Pre-ETS requirement:

- **No test seams.** A requirement never names a [test seam](../../GLOSSARY.md), its path or its switch, as the
  `pathable-engineering` plugin's `plan-verification` skill defines one in its `test-seams.md` reference. A criterion
  names the outcome; the seam is only how a test reaches it for now.
- **No implementation.** A requirement names no tables, endpoints, libraries, metric or setting names, or test steps.
  The one exception is a design constraint a person explicitly approved, under Design constraints.
- **Rule patterns.** The skill's Wording section says how each definition and acceptance criterion uses the `requirements`
  plugin's `rule-writing` skill, and which of its checks each one takes.
  Its Naming section says which numbers and conditions get a name; any other stays in its sentence. Define a named one
  under Definitions, or under Limits for a limit of an operations expectation, when only one requirement uses it, and in
  the [glossary](../../GLOSSARY.md) when another requirement or a spec uses it too.

## Public-source attribution

The `requirements` plugin's `requirement-writing` skill owns this rule, in its `sources.md` reference: what a link
holds, linking repository documents with relative links and external documents with full URLs, keeping a link that
cannot be reached and saying what limits access, and its Confidentiality section, under which public files, issue and
pull request titles and bodies never name a specific client or partner.

## Operator needs

What the people who run or change the system must detect, distinguish, measure, or do is an operations expectation: a
requirement with the Operations classification, in its own file. It serves the requirements it supports and is never a
section of one of them. The [planning file](../../.agents/planning.md#requirements) owns who relies on each
classification and the [Pre-ETS rules for expectations](../../.agents/planning.md#operations). A duty that answers to
an auditor or regulator is never an expectation, even when operators carry it out.

No requirement has an Observability section. The operator obligations that requirements once held in one are now
operations expectations; do not add the section to a new or changed requirement.

## Evidence ownership and traceability

The planning file's [Tests](../../.agents/planning.md#tests) section says what an automated test cites. This section
covers evidence outside the automated tests, and the tests that still cite a requirement until they are moved to claims.

Evidence artifacts own their relationships to requirement IDs. Requirements do not describe expected evidence, and
hold no inventory of implemented tests or execution results. When criteria change, identify existing evidence that may
no longer support the contract. Evidence intentionally created to verify a requirement must reference its ID; other evidence may do so when appropriate. Not every test
needs a requirement reference. New relationships require human approval before becoming authoritative. Agents may
propose incidental relationships in a PR for human review, but must not silently authorize inferred relationships.

Respect native conventions: Cucumber tags, readable Vitest descriptions or adjacent metadata, manual prose about
claims and limits, and policy-system conventions may differ. Readability takes priority over uniform annotations.
An ID reference alone does not establish an entire requirement. Assess supported claims, execution boundaries,
conditions, results where applicable, limitations, and remaining unsupported outcomes. Distinguish planned from
executed evidence, and installed monitoring from evidence that it functions correctly. Use the shared
`review-evidence` skill when assessing claims. Do not invent results.

A module or integration test that still cites a requirement names its ID in the enclosing `describe` title,
after the readable name: `describe("SessionService tenant admission [PREETS-SESSION-005]", ...)`. List every ID the
block's tests collectively support. The reference records which requirement the evidence serves; it does not claim
the block establishes that whole requirement, and the evidence remains bounded by its boundary and doubles. Tests
that protect internal or tooling expectations need no reference.

For BDD evidence, including its main-branch source rule, claim and requirement tags, and `@partial`, follow the
[requirements BDD conventions](../../.agents/skills/requirements-bdd-author/SKILL.md#conventions).

## Authoring and review

Write, change or retire a requirement of any classification with the `requirements` plugin's
`/requirements:write-requirement`. It drafts outside the branch, reviews the draft in separate passes, and shows a person
the final text once, before it writes any file here. The passes for terms, sentence form and length run nowhere else.
`/requirements:write-requirement review the terms` reviews the terms of every requirement instead. The repository-local
[review skill](../../.agents/skills/requirements-review/SKILL.md) assesses accepted contracts and evidence implications
without changing them. Inspect existing contracts and relevant engineering guidance first.
Stop for human decisions on conflicts with accepted requirements, material ambiguity, failure policy, scope,
conditions, or changes to established obligations. Resolve minor editorial ambiguity directly. Finalize once the
contract is sufficiently clear; surface non-blocking uncertainty without endless speculative questioning.

Explain material changes to the contract, dependents, the operations expectations that serve it,
existing evidence, and other domains before editing an existing requirement. Group logically dependent changes in
a PR; do not bundle unrelated changes just because they share a domain. Missing implementation or evidence is a legitimate gap, not a defect in
a clear contract.

## Review scope

Assess structure, IDs, dependencies, and organization through human review assisted by agents. Do not introduce
structural CI validators, lint scripts, schemas, indexes, RTMs, evidence adapters, result aggregation, verification
dashboards, or review triggers. This governance does not change the plugin planning flows or issue workflows.
