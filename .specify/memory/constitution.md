<!--
Sync Impact Report
Version change: 1.5.0 → 1.6.0 (MINOR: workflow guidance materially changed; no principle removed or redefined)
Reason: Every feature ran as a specification, plan, and slice stack with separate role sessions. The orchestration
loop runs each task in one lead session that delegates to clean-context subagents: the task is defined before the
loop starts, each task is one pull request reviewed locally before it is pushed, and verification follows the risk
matrix. Specification and plan stacks remain available only with the person's approval.
Modified principles: none redefined. Principle IV (client-component reason), Principle V (manual procedure, telemetry
contract) and Architecture Constraints (public signatures) now name a loop task's approved claims as the place these
are recorded, beside the plan and verification.md; their obligations are unchanged.
Modified sections: Development Workflow and Review steps 1-5 describe the loop; the specification, plan, and slice
stack becomes an approved option; step 7 names the independent reviewers.
Affected artifacts: docs/engineering/orchestration.md, the orchestrate skill, docs/engineering/git-workflow.md,
docs/engineering/verification-harness.md, docs/engineering/code-review.md, .github/PULL_REQUEST_TEMPLATE/change.md,
AGENTS.md (same pull request).
Follow-up: agent definitions for the loop's roles (next pull request); retirement of the notes-based gates, the ready
hook, the speckit-stack and orchestrate-stack skills, and the git workflow's stack sections (later pull request).
Open stacks finish under the rules in orchestrate-stack's legacy reference.
-->

# Pre-ETS Constitution

## Core Principles

### I. Evidence-Grounded Specification

Features MUST start from exactly one authorized GitHub delivery issue representing one reviewed
delivery-plan slice. Accepted requirements in current `origin/main`, the reviewed delivery plan,
the delivery issue, and approved project constraints are read-only authorities. Specifications MUST
trace the issue to applicable requirement IDs and criteria, distinguish source evidence, inference,
approved decisions, and open questions, and preserve the authorized scope. Client forms, prototype
behavior, historical Spec Kit artifacts, and current code MUST NOT become business rules without
validation. Domain terms and closed sets of values MUST have a clear definition and remain
consistent across specification, verification, plan, tasks, and implementation.

Specifications MUST describe stakeholder-observable behavior and constraints without choosing
module boundaries, libraries, dependency injection, internal algorithms, files, or runtime
composition. Each specification MUST include a sibling `verification.md` that maps authorized
claims to meaningful violations, the observation that distinguishes them, the evidence channel for
that observation, and planned automated, manual, and operational evidence. Planned procedures MUST
NOT be described as executed evidence.

Material uncertainty affecting behavior, data ownership, or access MUST be resolved before dependent
work. A blocking finding MUST identify: (1) the authoritative source; (2) the ambiguity or conflict;
(3) its impact; (4) the decision required; and (5) possible resolutions explicitly labelled as
proposals. Feature work MUST NOT edit its requirement, delivery-plan, or issue authorities to remove
a conflict or expand scope. Scope corrections MUST return to the owning governance workflow and
replace superseded content only after approval. This keeps implementation grounded in the client's
operations as understanding develops.

### II. Explicit Ownership and Authoritative Data

The frontend and backend MUST remain separate processes with implementation in its owning workspace.
The frontend process owns presentation, tenant configuration, authentication orchestration, and
temporary session/UI state. The Next.js workspace owns presentation and calls
`packages/frontend-services` for tenant configuration, authentication orchestration, and temporary
session state. The backend owns business rules, domain authorization, and durable domain records.

Session state MUST NOT become the business source of truth. When an object needs durable identity,
a business lifecycle, or access beyond its originating session, the frontend MUST persist it through
the backend API. After a successful write, the backend record is authoritative. Frontend caches and
session drafts MUST NOT substitute for domain persistence.

Each store MUST have one explicit owner. Frontend and backend MUST NOT share writable domain tables
or bypass their API boundary. Shared contracts MUST be introduced only for concrete cross-process
requirements; domain concepts MUST remain independent of UI and HTTP transport details.

### III. Tenant Isolation

Each request MUST bind to exactly one tenant through a single trusted host-binding boundary.
Unknown or invalid tenants MUST fail closed without substituting another tenant's configuration or
identity provider. Downstream frontend modules MUST receive the resolved tenant context rather than
reinterpret the URL.

Authentication callbacks and sessions MUST remain bound to the originating tenant. Tenant mismatch
MUST reject authentication or invalidate the session as appropriate. Session cookies MUST be
host-only. The backend MUST verify authentication and enforce tenant-scoped domain authorization
independently; frontend validation or possession of a record identifier MUST NOT confer access.

Features affecting these boundaries MUST specify and verify rejection paths as well as successful
access. Credentials, tokens, and real client records MUST NOT be committed as fixtures or examples.

### IV. Accessible, Server-Rendered UI

Accessibility, simplicity, and user ergonomics MUST be acceptance criteria for UI work. Interfaces
MUST provide semantic structure, meaningful accessible names, keyboard operation, visible focus,
appropriate focus movement, and understandable labels, instructions, and errors. Workflows MUST
make the next action and its outcome clear and avoid unnecessary steps or repeated input.

UI MUST use the team's `@pathableai/react` component library. Before creating or changing UI,
contributors MUST read the installed package's `agent-guidance/pathable-react/SKILL.md` and relevant
linked guidance. Component defects and missing component capabilities MUST be reported in the
library's issue tracker, or linked to an existing matching issue, with a reproducible example or
concrete use case and expected behavior. Local replacements or workarounds MUST NOT silently hide
library gaps; any temporary workaround MUST document its issue, reason, and removal condition.

Pages MUST default to server rendering. Client components and browser state MUST be limited to
interactions that require them, with the reason recorded in the plan, or for a task run through the orchestration loop in its
approved claims. Introducing an interactive
control MUST NOT move unrelated page composition or data loading into the client. Semantic controls
and straightforward composition MUST take precedence over custom interaction machinery.

Using the library does not establish accessibility by itself. Feature verification MUST exercise the
actual composed experience, including relevant keyboard and focus behavior.

### V. Meaningful Behavioral Tests

Tests MUST protect a named requirement, business rule, failure mode, or user capability. E2E scenarios
MUST trace from domain workflow to experience specification to observable behavior in the running
product. Titles, actions, and outcomes MUST use language recognizable to product, design, and
engineering reviewers.

Playwright tests MUST exercise user intent and assert a meaningful outcome. Static text inventories,
element-existence checks, and assertions that merely mirror implementation MUST NOT serve as
workflow coverage. Text assertions are valid when the text is itself a required outcome, such as a
validation error or a saved record visible after submission. An action normally proves the control
can be used; a preceding visibility assertion MUST have a separate behavioral purpose.

Locators MUST use user-facing semantics: labels for labeled capabilities, roles and accessible names
when the role matters, and text when the copy is part of the experience contract. Test IDs are
permitted only when no meaningful user-facing semantic identity exists, with the reason documented.
Tests MUST NOT bypass missing labels or roles by adding test IDs. CSS classes, DOM ancestry, sibling
relationships, framework internals, and incidental element types MUST NOT define E2E contracts.

E2E assertions MUST target outcomes users can perceive or use. Internal API, persistence, and
component contracts MUST be tested at the appropriate lower layer when they need independent
verification. A test MUST survive an HTML refactor that preserves its specified experience.
Abstractions MUST preserve visible actions and domain language instead of obscuring the workflow.

Verification MUST cover relevant failure, permission, validation, and persistence behavior as well
as the successful path. Persistence requirements MUST be demonstrated across the applicable reload
or session boundary; a success message alone is insufficient. Test scope MUST follow the change's
behavior and risk, without adding redundant tests to inflate counts. Fixtures MUST be synthetic and
isolated so tests do not depend on execution order or another test's state.

Feature verification and module-contract evidence MUST remain distinct. Every feature MUST include
a non-empty, agent-executable manual procedure, in `verification.md` for a stack or in the task's approved claims
for a task run through the orchestration loop, that observes a composed feature outcome not merely
duplicated by automated scenarios. Module evidence MUST start from an actual consumer claim and may
use public-interface examples, useful properties, real integration evidence, existing evidence, or
manual/transient probes at the smallest meaningful boundary. Manual module evidence is conditional;
manual feature verification is standard.

Runtime telemetry is part of the verification harness. When a claim's approved evidence channel in
`verification.md` or in a loop task's approved claims is server or browser telemetry, the plan, or for a loop task
those approved claims, MUST design the span, log, or metric that exposes the runtime fact in a telemetry contract, and that instrumentation is committed product
code. Facts observed through browser interaction, assistive technology, module tests, or
requirements BDD need no committed telemetry. Telemetry MUST NOT carry credentials, cookies, session
references, tokens, OIDC codes, state, or nonces, PHI, personal data, or raw subject identifiers; a
fact that cannot be emitted safely MUST be verified another way. Ad-hoc probes and instrumentation
outside an approved telemetry contract MUST include cleanup and MUST NOT be committed.

Telemetry evidence MUST come from inspecting real logs, traces, or metrics manually, through a
verification agent, or with temporary probes. Durable tests MUST NOT assert log text, spans,
attributes, telemetry payloads, or exporter wiring. Retained evidence MUST identify the revision,
environment, safe inputs/actions, observation, result, and limitations without credentials, PHI, or
other sensitive values.

The project's reference is
[Playwright E2E Testing Best Practices](https://app.notion.com/p/3bb7cbd04b6d81729a42e209d82aad1a).
These rules incorporate its semantic workflow approach. Gherkin and test-first sequencing are not
blanket requirements; a feature plan MUST identify the scenarios, test layers, and validation order
needed to prove its acceptance criteria.

### VI. Simplicity and Verifiable Quality

Changes MUST stay within the specified scope. New dependencies, abstractions, shared packages, or
infrastructure MUST answer a current requirement and have an explicit owner. Direct package scripts
and existing conventions MUST be preferred over custom wrappers or parallel tooling.

Strict TypeScript settings MUST apply to all code, including non-Effect code. Contributors MUST run
the applicable behavior checks and repository quality gates, investigate failures, and report any
unverified behavior accurately. Blanket suppressions, weakened checks, and tests without meaningful
failure signals MUST NOT be used to obtain a passing result.

Engineering design MUST proceed from actual consumers inward: module ownership and dependency
direction, then concrete public TypeScript signatures and error semantics, then contract evidence,
then private implementation. Public contracts MUST state inputs, success semantics, expected errors,
invariants, validation ownership, compatibility, and Effect environment requirements where
applicable. Provider interfaces, services, re-exports, packages, and future-shaped types MUST NOT be
introduced without a current consumer.

## Architecture Constraints

- Use one repository-root Spec Kit workflow and constitution for the coordinated product.
- Use pnpm from the root, one root lockfile, and private ESM workspaces under `packages/` in the
  `@pathableai` scope. Runtime and dependency versions belong in their existing configuration files.
- The frontend is an SSR-first Next.js App Router application. The planned backend is a stateless
  RESTful Effect v4 service; this decision does not imply that backend workflows already exist.
- Before designing or changing Effect code in `packages/frontend-services`, `packages/backend`, or
  `packages/domain`, agents MUST read [Effect agent guidance](../../docs/engineering/effect-guidance.md)
  and the affected workspace `AGENTS.md`. The Next.js app in `packages/frontend` is not an Effect
  workspace and MUST NOT import `effect`. Consult relevant upstream Effect documentation and source
  matching the installed version, then verify APIs against installed Effect declarations.
- Feature planning MUST decide module structure before public contracts, public contracts before
  evidence, and evidence before private implementation architecture. Plans, or for a task run through
  the orchestration loop its approved claims, MUST record exact signatures for affected public modules and distinguish expected errors from defects and
  interruption. Effect-native capabilities are preferred when they solve an actual Effect workflow;
  pure TypeScript and framework adapters remain idiomatic, and host-owned runtimes are reused rather
  than constructed per operation.
- The frontend owns OIDC login through the broker and first-party server-side sessions. The broker
  handles tenant identity-provider protocols. The backend verifies broker tokens independently.
- Redis holds frontend session state. Postgres holds separately owned frontend tenant configuration
  and backend domain data. The backend MUST NOT read Redis sessions or persist frontend form drafts.
- Local Compose provides external services; frontend and backend development processes run on the
  host. Machine-local credentials and deployment settings MUST remain outside committed secrets.

Detailed strategies live in [multi-tenancy](../../docs/multi-tenancy.md),
[authentication](../../docs/authentication.md), [session state](../../docs/session-state.md),
[domain persistence](../../docs/domain-persistence.md), and
[local services](../../docs/docker-compose.md). Feature plans MUST consult applicable strategies and
resolve conflicts explicitly before implementation. These documents describe intended architecture;
implementation and verification status MUST be established from repository evidence.

## Development Workflow and Review

Process weight follows the risk matrix that the
[Git and pull request workflow](../../docs/engineering/git-workflow.md#risk) defines and the delivery issue and pull
request record: reversibility, blast radius, and data, plus a regulatory attribute. Its classifier sets a floor for
each value from the change's paths and linked requirements. Work that is one-way, cross-cutting, touches personal or
protected health information, or links a Regulatory or Security requirement is verifier-required work. Agents MUST NOT
set a value below its floor. Work linked to a requirement classified Regulatory or Security MUST keep that regulatory
attribute unless a feature-specific exception under Governance is approved.

Each task runs through the loop that [Orchestration](../../docs/engineering/orchestration.md) defines: one lead
session that delegates implementation and checks to clean-context subagents and runs the independent reviews and
verification its risk requires on local commits before anything is pushed. A person's approval of the pull request is
the gate. Stacks opened before the loop, and tasks started before its agent definitions exist, finish under the
rules that [Orchestration's Transition](../../docs/engineering/orchestration.md#transition) names.

1. Start from one defined task: an authorized delivery issue, part of one, a documentation change, or text a person
   supplies; a feature starts from a delivery issue, as Principle I requires. It MUST name its outcome, scope, exclusions, and requirement IDs; when one is missing, the lead stops and
   asks rather than writing scope. Read the reviewed delivery slice and accepted requirements from current
   `origin/main`, and report material authority conflicts in the required five-part format instead of guessing or
   editing an authority.
2. Keep each task to one reviewable pull request. Work too large for one is split into separate tasks. A
   specification, plan, and slice stack is used only with the person's approval, and then follows Principles I and V
   for its `spec.md`, `verification.md`, and telemetry contract.
3. Before implementation, the person approves the task's claims. A feature task carries its agent-executable manual
   procedure (Principle V). When the risk requires the verifier, the task carries numbered claims, each with its
   observation and evidence channel, plus one claim for each irreversible change. The approved claims also hold any
   telemetry contract rows (signal, attributes, allowed data classes), client-component reason (Principle IV), and
   new public signature (Architecture Constraints) the task needs. When the task lacks them, the lead drafts them
   from the acceptance criteria and the person approves them once.
4. Implement through the loop's implementer and checker, and commit only work a fresh checker has passed. Each
   feature's manual procedure runs against the running head: the verifier runs it when the risk requires the
   verifier, the UX reviewer walks it for frontend UI, and otherwise a checker runs it with the feature's BDD and
   module tests.
5. Before the pull request opens, the reviewers and the verifier that the risk requires report on the local head,
   the verifier from the running application, at the depth its risk requires, as described in
   [the verification harness](../../docs/engineering/verification-harness.md#verification-by-risk). Every finding is
   answered with a fix or a written justification. For UI, review the installed PathAble guidance and report library
   gaps upstream as required by Principle IV.
6. Before committing, run the repository checks in
   [AGENTS.md](../../AGENTS.md#before-committing), plus feature-specific checks, and preserve the
   root pre-commit hook that AGENTS.md describes.
7. Review, through the loop's independent reviewers, for acceptance-criteria coverage, meaningful assertions,
   accessibility, ownership, tenant isolation, and unnecessary complexity. Report what was actually tested and any limitations.
   Passing static checks MUST NOT be described as proof of runtime workflows.

Root policy and workspace-local configuration MUST retain the ownership described in
[AGENTS.md](../../AGENTS.md). Runtime Effect guidance lives in
[docs/engineering/effect-guidance.md](../../docs/engineering/effect-guidance.md)
alongside root and workspace `AGENTS.md` files. [README.md](../../README.md) is the
operational command reference.

## Governance

This constitution governs project specifications, plans, implementation, and review. Operational
instructions and detailed architecture documents MUST remain consistent with it. When a conflict
arises, contributors MUST identify the conflict and resolve the affected decision explicitly rather
than silently reinterpret a principle.

Amendments MUST state the reason, changed rules, affected artifacts, and any migration or follow-up
work, and require project-maintainer approval through review. Feature-specific exceptions MUST name
the affected rule, justification, scope, and removal condition and receive maintainer approval before
dependent implementation. A permanent change to a principle requires an amendment.

Constitution versions use semantic versioning: MAJOR for incompatible principle removals or
redefinitions, MINOR for new principles or materially expanded guidance, and PATCH for wording or
clarifications that preserve obligations. Amendments MUST update the Sync Impact Report and last
amended date while preserving the original ratification date.

Plans and pull requests MUST be reviewed against the applicable principles. Any required follow-up
synchronization MUST be recorded; this constitution workflow modifies only this file.

**Version**: 1.6.0 | **Ratified**: 2026-09-13 | **Last Amended**: 2026-11-30
