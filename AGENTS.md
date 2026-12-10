# Repository guidance

Before a task, read its owner below. Each decision has one owning document; others link to it rather than restate
it. The [constitution](.specify/memory/constitution.md) owns the principles and governs conflicts. Cursor reads this
file too, so the repository keeps no separate Cursor rules. Each workspace's `AGENTS.md` applies when changing it.

## Where guidance lives

- Writing or changing code: [Coding conventions](docs/engineering/coding-conventions.md)
- Setup, commands, tool configuration: [README](README.md); Claude Code permissions: [guardrails](README.md#claude-code-guardrails)
- Spec Kit specifications and plans: [Spec Kit features](docs/engineering/spec-kit-features.md); branches, commits, pull requests, risk, `specs/`: [Git workflow](docs/engineering/git-workflow.md)
- Implementing a delivery-issue task; role models and effort: [Orchestration](docs/engineering/orchestration.md); the loop's profile for the shared `pathable-engineering` `orchestrate` skill: [`.agents/orchestration.yml`](.agents/orchestration.yml)
- Planning, implementing, or verifying a feature: the `plan-verification` skill and [Verification harness](docs/engineering/verification-harness.md), and for observing a running head the agent harness [`.agents/verification-harness.md`](.agents/verification-harness.md); writing or reviewing tests and evidence: the `review-evidence` skill; why: the `verification-principles` skill. These skills come from the `pathable-engineering` plugin; [Verification principles](docs/engineering/verification-principles.md) links to them for agents without the plugin and records how Pre-ETS applies them
- Code review; drift review; guidance retrospective: [Code review](docs/engineering/code-review.md); the `pathable-engineering` `drift-review` skill and [`.agents/drift-review.md`](.agents/drift-review.md); [retrospective](docs/engineering/guidance-retrospective.md)
- Tests; requirements BDD: [Testing as evidence](docs/engineering/testing/README.md); [requirements BDD](docs/engineering/testing/requirements-bdd.md)
- Specs (literate Alloy and Quint); the example and its checks: [docs/spec](docs/spec/README.md); the `formal-specs` plugin skills (`spec-writing`, `spec-check`); [`.agents/planning.md`](.agents/planning.md#specs)
- Requirements; delivery planning and issues: [Durable requirements](docs/requirements/README.md); [delivery planning](docs/delivery/README.md)
- Operations expectations (what operators, on-call and developers running the system rely on): the `operations` plugin skills (`operations-writing`, `write-operations-expectation`) and its `operations-reviewer` agent; [Operations expectations](docs/operations/README.md)
- Domain terms: the root `GLOSSARY.md`; the `pathable-engineering` `domain-modeling` skill
- Planning by interview: the `pathable-engineering` `grill-me`, `grill-with-docs` and `grilling` skills; this repository's design trees, next steps, vocabulary and decision owners: [`.agents/planning.md`](.agents/planning.md)
- Effect code: [Effect guidance](docs/engineering/effect-guidance.md)
- Modules, imports, source layout; Fallow findings: [Fallow](docs/engineering/fallow.md); [module boundaries](docs/engineering/coding-conventions.md#module-boundaries)
- Telemetry, local Grafana, Grafana MCP: [Observability](docs/observability.md)
- Tenancy, authentication, sessions, domain persistence, local services: [Multi-tenancy](docs/multi-tenancy.md); [authentication](docs/authentication.md); [session state](docs/session-state.md); [domain persistence](docs/domain-persistence.md); [local services](docs/docker-compose.md)

## No check suppressions

`pnpm lint` refuses ESLint inline configuration comments and `@ts-ignore`,
`@ts-expect-error`, `@ts-nocheck`, `fallow-ignore` and `@effect-diagnostics`
comments, and `pnpm check:task` names every changed file that configures a check.
No tool refuses the rest, so agents MUST NOT lower an Effect rule in
`diagnosticSeverity` or add Fallow ignore patterns, baselines, `allowUnmatched`
entries, or weaker severities or complexity thresholds. Fix the underlying error or
warning. Only a person may disable a check, by changing its configuration in the same
pull request; an agent that believes a finding needs that stops and asks.

## Protected health information

Agents never connect to a system that can hold protected health information: a
deployed application's database, session store, logs, or telemetry, in staging or
production. The repository, its history, and its fixtures hold no such data, so an
agent works only with the code, local services, and synthetic data. No agent
environment, local or cloud, holds production or staging credentials, connection
strings, or network secrets. A cloud environment for agent sessions or scheduled
tasks allows only the hosts its task needs, and none that reach deployed systems;
that allowlist enforces this rule, and a task that needs only GitHub uses network
access None. Changing an agent environment's allowlist or secrets is a decision for
a person.

## Before committing

Run from the repository root, plus any feature-specific checks, and investigate
findings:

1. `pnpm typecheck`, `pnpm build`, and `pnpm lint`. In Effect workspaces `lint`
   includes `lint:effect`, the Effect language-service diagnostics that `tsc` does not
   report; run it while editing Effect code.
2. `pnpm format:check`. Apply lint fixes before `pnpm format:write`, then verify lint
   and formatting both pass.
3. `pnpm check:unused` and `pnpm check:health` for every scope, then
   `pnpm check:changes` for findings introduced since the base. The pre-commit hook
   also runs `check:changes`, but the two whole-scope checks remain required before
   completing work. Report and resolve findings as
   [Fallow during development](docs/engineering/fallow.md#responding-to-a-finding)
   describes.
