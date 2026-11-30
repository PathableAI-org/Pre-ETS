---
name: grill-with-docs
description: Interview a person to sharpen a Pre-ETS plan or design while settling its terms and decisions in their owning documents. Use when a plan depends on naming or on decisions that should be recorded.
disable-model-invocation: true
---

# Grill with docs

<!-- Adapted from mattpocock/skills skills/engineering/grill-with-docs/SKILL.md @ v1.3.1. MIT License, Copyright (c) 2026 Matt Pocock. -->

Run the `grilling` and `domain-modeling` skills together: grill in rounds, and
as terms and decisions settle, follow `domain-modeling` to check them against
their owners and propose recording them.

Terms land in the root `GLOSSARY.md`. Decisions land in the document that owns
their topic, as the routing table in [AGENTS.md](../../../AGENTS.md) assigns
it; `domain-modeling` names those owners. There is no ADR directory.

When grilling ends with a shared understanding of a delivery, point the person
onward as the `grill-me` skill does.
