---
applyTo: ".agents/skills/requirements-bdd-*/**"
---

# Requirements BDD skill review

Review against the author skill's Conventions section (main-branch baseline, requirement tags and partial coverage),
which owns them for all three skills; the review and scaffold skills link to it rather than restate it. Check concise skill descriptions, frontmatter names, and relative links.

Preserve distinct workflows: author writes bounded requirement-tagged scenarios; scaffold reuses existing TypeScript
steps and adds missing bindings in the active suite; review reports findings without editing by default. All inspect
current main-branch requirements and report unavailable baseline access. Slice/issue context cannot add obligations.
Check semantic assertions, feature-level `@partial`, continued execution, and separation of completeness from runtime
verification. Steps and relevant helpers need review, not only Gherkin prose.

The skills may not write features into the retired directory,
invent requirement IDs, require comprehensive matrices or coverage percentages, or overwrite the historical ledger.
Do not add implicit commits, GitHub writes, product changes, approval promotion, or generated traceability matrices.
