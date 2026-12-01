# Repository guidance

Before a task, read its owner below. Each decision has one owning document; others link to it rather than restate
it. The [constitution](.specify/memory/constitution.md) owns the principles and governs conflicts. Cursor reads this
file too, so the repository keeps no separate Cursor rules. Each workspace's `AGENTS.md` applies when changing it.

## Where guidance lives

- Writing or changing code: [Coding conventions](docs/engineering/coding-conventions.md)
- Setup, commands, tool configuration: [README](README.md); Claude Code permissions: [guardrails](README.md#claude-code-guardrails)
- Specifications, plans, branches, commits, pull requests, risk, `specs/`: [Git workflow](docs/engineering/git-workflow.md)
- Implementing a delivery-issue task; role models and effort: [Orchestration](docs/engineering/orchestration.md)
- Planning, implementing, or verifying a feature: [Verification harness](docs/engineering/verification-harness.md); why: [principles](docs/engineering/verification-principles.md)
- Code review; drift review; guidance retrospective: [Code review](docs/engineering/code-review.md); [drift review](docs/engineering/drift-review.md); [retrospective](docs/engineering/guidance-retrospective.md)
- Tests; requirements BDD: [Testing as evidence](docs/engineering/testing/README.md); [requirements BDD](docs/engineering/testing/requirements-bdd.md)
- Requirements; delivery planning and issues: [Durable requirements](docs/requirements/README.md); [delivery planning](docs/delivery/README.md)
- Domain terms: the root `GLOSSARY.md`; the `domain-modeling` skill
- Effect code: [Effect guidance](docs/engineering/effect-guidance.md)
- Modules, imports, source layout; Fallow findings: [Fallow](docs/engineering/fallow.md); [module boundaries](docs/engineering/coding-conventions.md#module-boundaries)
- Telemetry, local Grafana, Grafana MCP: [Observability](docs/observability.md)
- Tenancy, authentication, sessions, domain persistence, local services: [Multi-tenancy](docs/multi-tenancy.md); [authentication](docs/authentication.md); [session state](docs/session-state.md); [domain persistence](docs/domain-persistence.md); [local services](docs/docker-compose.md)

## No check suppressions

Coding agents MUST NOT disable ESLint, Fallow, TypeScript, or any other check via
comments or suppressions (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`,
`@ts-nocheck`, `fallow-ignore`, `@effect-diagnostics`, ignore directives, and
similar). Lowering an Effect language-service rule in `diagnosticSeverity` is a
suppression too. Do not add Fallow ignore patterns, baselines, `allowUnmatched`
entries, or weaker complexity thresholds to accommodate new code. Always fix the
underlying error or warning; a pre-commit hook failure is a signal to fix code, not
to silence the checker. Only human developers may disable a check; if an agent
believes a finding truly needs a disable, it must stop and ask the user.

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
findings rather than adding suppressions:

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
