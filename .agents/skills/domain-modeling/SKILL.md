---
name: domain-modeling
description: Sharpen the Pre-ETS domain vocabulary in GLOSSARY.md and route its decisions to their owning documents. Use when discussing terminology or naming, when a term conflicts with how a requirement, strategy document or the code uses it, or when a decision should be recorded.
---

# Domain modeling

<!-- Adapted from mattpocock/skills skills/engineering/domain-modeling/SKILL.md, ADR-FORMAT.md and GLOSSARY-FORMAT.md @ v1.3.1. MIT License, Copyright (c) 2026 Matt Pocock. -->

Actively sharpen this project's language and route its decisions as you
design: challenge terms, invent edge cases and propose writing down what
settles. Merely reading a document for vocabulary is not this skill.

`GLOSSARY.md` at the repository root owns the Pre-ETS domain vocabulary. This
repository is a single context. If the file does not exist yet, tell the person
the glossary has not been bootstrapped and ask before writing it; do not create
it on your own. Never create `docs/adr/` or `GLOSSARY-MAP.md`: decisions go to
the documents that own their topic, as the "Decisions" section below says and
the routing table in [AGENTS.md](../../../AGENTS.md) assigns.

Follow the [public-source attribution](../../../docs/requirements/README.md#public-source-attribution)
rule in everything you propose: never name a specific partner or client in a
glossary entry, example, quotation, decision or link label. Use generic
attribution such as "source provider" or "client-supplied form".

## Terms

### Challenge against the glossary and the current owners

When the person uses a term that conflicts with its owner, say so at once.
Check first against `GLOSSARY.md`, if it exists, then against:

- The requirement area tokens (`TENANT`, `SESSION`, `SECURITY`, `HIPAA`,
  `INFRA`, `ONSITE`, and any other token already allocated) and the wording of
  accepted requirements under `docs/requirements/`, including the shared source
  context in `docs/requirements/context/`. Read the
  [requirements guide](../../../docs/requirements/README.md) for how they are
  organized.
- The strategy documents: [multi-tenancy](../../../docs/multi-tenancy.md),
  [authentication](../../../docs/authentication.md),
  [session state](../../../docs/session-state.md) and
  [domain persistence](../../../docs/domain-persistence.md).
- The code: module, service, schema and type names in the workspace that owns
  the concept, found through that workspace's `AGENTS.md`.

Requirements own behavior and the strategy documents own design;
`GLOSSARY.md` defines what terms mean. When a glossary term would contradict
one of them, surface it rather than silently diverging.

Example: "The session requirements use 'session' for the authenticated
application session that idles out, but you seem to mean one coaching visit
with a participant. The on-site requirements call that a service record. Which
do you mean?"

### Sharpen fuzzy language

When a term is vague or overloaded, propose one canonical term and say which
others to avoid. For example, "tenant", "organization", "agency" and
"provider" may all be used for the deployment a request resolves to; pick one
and list the rest under `_Avoid_`.

### Stress-test with scenarios

Invent concrete edge cases that probe the boundary between two concepts and
force the person to be precise: a coach who opens the same tenant in two tabs,
a service record started but given no end time, a request whose host names a
tenant different from the one its session is bound to, a record deleted from
the ordinary workflow but still retained.

### Cross-check the code

When the person says how something works, check that the requirements, the
strategy documents and the code agree. Surface any contradiction: "The session
state document says an expired session is never revived, but this read path
returns the record after its deadline. Which is right?" Do not resolve it by
choosing one side yourself: a contradiction with an accepted requirement goes
to the person as a requirements decision, and code that departs from an
accepted contract is a defect for a delivery to fix.

### Propose GLOSSARY.md entries inline

When a term is resolved, propose its `GLOSSARY.md` entry right there. Do not
batch terms up: show each proposed entry or change as it settles, and write it
only when the person says yes. If the person later disagrees, propose the edit
or removal at once.

`GLOSSARY.md` is a glossary and nothing else: not a requirement, a spec, a
scratch pad or a place for decisions.

#### Format

This example shows the format only. Its terms are illustrations, not settled
definitions.

```md
# Pre-ETS

Pre-ETS: a multi-tenant application in which job coaches document services
they deliver to participants.

## People

**Coach**:
The authenticated person who delivers a service to a participant and
documents it.
_Avoid_: Staff, worker

**Participant**:
The person receiving a service a coach documents.
_Avoid_: Client, consumer

## Records

**Service record**:
The documentation of one on-site job-coaching service delivered to one
participant.
_Avoid_: Visit, session, log
```

Rules:

- **Structure.** A title, a one or two sentence description of the context and
  why it exists, then terms, grouped under subheadings when clusters emerge. A
  flat list is fine if all terms belong to one area.
- **Entry.** `**Term**:` then a one or two sentence definition of what it IS,
  not what it does, then an `_Avoid_:` line with the rejected synonyms, when
  there are any.
- **Be opinionated.** When several words name one concept, pick the best and
  list the others under `_Avoid_`.
- **Only terms specific to this project.** No general programming or
  regulatory concepts (timeouts, error types, OIDC, PHI), even if the
  repository uses them heavily. Ask: does this term mean something particular
  in Pre-ETS?
- **No implementation details.** No file paths, and no service, schema, table,
  cookie or configuration names as the definition. An entry may name the
  requirement area or the public type it corresponds to only when that helps a
  reader find it, as a trailing mention and never as the definition; if the
  definition would change when the implementation changes, leave it out.
- **No partner or client names**, as the attribution rule above requires.

If a settled term needs a change to a requirement, a strategy document or the
code, route it as the "Decisions" section below says. If no owner fits, ask
where it belongs; do not invent a home.

## Decisions

Offer to record a decision only when all three hold:

1. **Hard to reverse**: changing your mind later costs something real.
2. **Surprising without context**: a future reader will wonder why it was done
   this way.
3. **The result of a real trade-off**: there were genuine alternatives and one
   was picked for specific reasons.

If any is missing, skip it. An easy decision will simply be reversed, an
unsurprising one needs no explanation and an obvious one has no alternative to
record.

Route it to the owner of its topic:

- **Product behavior**: a new or changed requirement, proposed through the
  `requirements-author` skill in a requirements pull request. Never edit a
  requirement directly from this skill.
- **A principle**: a proposed amendment to the
  [constitution](../../../.specify/memory/constitution.md), stated as its
  [governance](../../../.specify/memory/constitution.md#governance) section
  requires.
- **Design of an existing strategy**: that strategy document, in the change
  that makes the design true.
- **Process, roles, models or tooling**: the owning document under
  `docs/engineering/`, as the routing table in
  [AGENTS.md](../../../AGENTS.md) assigns it.
- **One delivery's choice**: that delivery issue, including the alternatives
  considered and rejected.

Keep each entry short: the decision, one to three sentences on why, and the
rejected options when their rejection is not obvious. Show the proposed edit
and apply it only when the person says yes.
