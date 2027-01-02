# Repository guidance

Before a task, read its owner below. Each decision has one owning document; others link to it rather than restate
it. Cursor reads this file too, so the repository keeps no separate Cursor rules. Each workspace's `AGENTS.md` applies
when changing it. Engineering guides under `docs/engineering/` are written for people; agents do not read them by
default.

## Where guidance lives

- Writing or changing code: [Coding rules](#coding-rules) below and the workspace's `AGENTS.md`; comments and JSDoc in TypeScript: the `pathable-engineering` `code-comments` skill, whose `comment-reviewer` agent the orchestrate loop runs on a TypeScript change
- Setup, commands, tool configuration: [README](README.md); Claude Code permissions: [guardrails](README.md#claude-code-guardrails)
- Branches, commits, pull requests: the orchestrate extension's [Git facts](.agents/skills/orchestrate/SKILL.md#git-facts); risk: its [risk reference](.agents/skills/orchestrate/risk.md)
- Implementing a spec or child-issue task: the repository's `orchestrate` skill, [`.agents/skills/orchestrate/`](.agents/skills/orchestrate/SKILL.md), which extends the shared `pathable-engineering` `orchestrate` skill through its profile [`.agents/orchestration.yml`](.agents/orchestration.yml); role models and effort: [models and effort](.agents/skills/orchestrate/models-and-effort.md)
- Planning, implementing, or verifying a feature: the `plan-verification` skill, and for observing a running head the agent harness [`.agents/verification-harness.md`](.agents/verification-harness.md); writing or reviewing tests and evidence: the `review-evidence` and `property-testing` skills; why: the `verification-principles` skill. These skills come from the `pathable-engineering` plugin. A test that protects a spec claim: the `requirements` plugin's `claim-coverage` skill, the `formal-specs` plugin's `spec-tests` skill and [`.agents/planning.md`](.agents/planning.md#tests), which says where tests live and what each cites
- Code review: the code reviewer's [Pre-ETS addendum](.agents/roles/code-reviewer.md) and the shared reviewer [agent rules](.agents/agent-rules.md); drift review: the `pathable-engineering` `drift-review` skill and [`.agents/drift-review.md`](.agents/drift-review.md); guidance retrospective: the `guidance-retrospective` skill
- Requirements BDD: the `requirements-bdd-author`, `requirements-bdd-review` and `requirements-bdd-scaffold` skills
- Specs (literate Alloy and Quint) and their checks: [docs/spec](docs/spec/AGENTS.md); the `formal-specs` plugin skills (`spec-writing`, `spec-check`) and its reviewer agents, which the orchestrate loop runs on a spec change; asked what a spec misses: its `assess-spec` skill; asked which claims the tests protect: the `requirements` plugin's `assess-tests` skill; [`.agents/planning.md`](.agents/planning.md#specs)
- Requirements: [Durable requirements](docs/requirements/README.md); writing, changing or retiring one of any classification, or reviewing the terms they use: the `requirements` plugin's `/requirements:write-requirement`, which a person runs; planning milestones, specs and child issues: the `pathable-engineering` planning flows (`grill-me`, `to-milestone`, `epic-milestone`, `to-epic`, `to-tickets`), which read the [planning file](.agents/planning.md)
- Operations expectations (what operators, on-call and developers running the system rely on): a classification of requirement; the `requirements` plugin's `operations-writing` and `write-requirement` skills and its `requirements-reviewer` agent; [`.agents/planning.md`](.agents/planning.md#operations); [Operations expectations](docs/operations/README.md)
- Domain terms: the root `GLOSSARY.md`; the `pathable-engineering` `domain-modeling` skill
- Planning by interview: the `pathable-engineering` `grill-me`, `grill-with-docs` and `grilling` skills; this repository's design trees, next steps, vocabulary and decision owners: [`.agents/planning.md`](.agents/planning.md)
- Effect code: the local Effect source in [Effect developer setup](README.md#effect-developer-setup), the [Coding rules](#coding-rules) and the Effect workspace's `AGENTS.md`
- Modules, imports, source layout; Fallow findings: [Module boundaries](#module-boundaries); [Complexity and Fallow](#complexity-and-fallow)
- Telemetry, local Grafana, Grafana MCP: the [verification harness](.agents/verification-harness.md#telemetry-conventions); [Grafana MCP server](README.md#grafana-mcp-server)
- Tenancy, authentication, sessions: the [specs](docs/spec/README.md) and the requirements they serve; session state and domain persistence: [the backend guidance](packages/backend/AGENTS.md#session-state-and-domain-persistence); local services: [Local external services](README.md#local-external-services)

## Coding rules

These hold in every TypeScript workspace under `packages/`. Each workspace's `AGENTS.md` adds its own.

- `exactOptionalPropertyTypes` is on. Type an optional property you own as `readonly x?: T | undefined` and pass a
  possibly-undefined value directly. Do not spread `x === undefined ? {} : { x }` or branch to build two object
  shapes; lint rejects the spread. Use those forms only where a third-party type rejects `undefined`, and say why in a
  comment.
- Let TypeScript infer local types. Annotate exported signatures, and values whose inferred type would be wrong, not
  every intermediate `const`.
- Where a shared plugin skill and the repository document that owns a topic differ, follow the owning document, and
  ask a person to decide the difference.

### Module boundaries

- Modules isolate logic recursively. A public entry such as `src/tenant.ts` owns private child modules under
  `src/tenant/`. Only the owning parent imports its children. Sibling modules and external tests use the parent's
  public entry; they never import a sibling's children. Re-export a child's capability through the parent only when a
  current consumer needs it.
- Before adding a helper, constant or type, search the owning workspace and the package that shares it (frontend-services
  and the Next app share cookies, cache headers and host handling) for an existing one. Reuse it through its owner's
  public entry, or move it to the one module that should own it. Do not copy it.
- Build modules and capabilities for actual behavior, not speculative future consumers. A future integration or a
  synthetic test does not justify an unused provider or service contract; defer a secrets module or provider until
  there is a real secret to read.
- Fallow zones do not enforce this rule: an import can pass Fallow and still break it. When a Fallow finding or preset
  zone disagrees with an established module boundary, keep the layout, explain the conflict and ask a person before
  changing `.fallowrc.json` or moving files.

### Complexity and Fallow

- Fix a complexity finding by changing the representation, not by moving branches into single-use helpers. Describe
  untrusted input as a Schema decoded once, a fixed mapping as a lookup object or a `switch` on a literal union, and
  several equal comparisons as one boolean expression. Extract a helper only when it names a reusable concept or has a
  second caller.
- Agents do not run `fallow similar-code setup`. When `fallow similar-code` reports its local model missing, ask a
  person to run the setup.
- On a Fallow finding: fix a violation the change introduced; leave a pre-existing finding in place and report it as
  pre-existing, using `pnpm check:changes` to tell the two apart; when a finding looks like a false positive or a
  legitimate exception, explain the conflict and ask a person. Do not restructure code only to move a metric.
- Do not install or rewrite Fallow hooks.

## No check suppressions

`pnpm lint` and the pre-commit hook (lint-staged) run `scripts/check-suppressions.ts`,
which refuses every `oxlint-disable`, `eslint-disable`, `@ts-ignore`, `@ts-expect-error`,
`@ts-nocheck`, `fallow-ignore` and `@effect-diagnostics` comment in tracked source.
oxlint also ignores `eslint-disable` comments and reports an unused `oxlint-disable` comment as an error,
and `pnpm check:task` names every changed file that configures a check.
No tool refuses the rest, so agents MUST NOT lower an Effect rule in
`lint/effect-diagnostics.ts` or in a tsconfig `diagnosticSeverity`, or add Fallow ignore patterns, baselines, `allowUnmatched`
entries, `@expected-unused` tags, or weaker severities or complexity thresholds. Fix the underlying error or
warning. Write no `@public` or `@api public` JSDoc tag either: Fallow stops reporting an export that carries one as
unused. Only a person may disable a check, by changing its configuration in the same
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

1. `pnpm typecheck`, `pnpm build`, and `pnpm lint`. In Effect workspaces `lint` runs
   oxlint through `effect-tsgo oxlint --type-aware`, which also reports the Effect
   diagnostics that `tsc` does not; run that workspace's `lint` while editing Effect code.
2. `pnpm format:check`. Apply lint fixes before `pnpm format:write`, then verify lint
   and formatting both pass.
3. `pnpm check:unused` and `pnpm check:health` for every scope, then
   `pnpm check:changes` for findings introduced since the base. The pre-commit hook
   also runs `check:changes`, but the two whole-scope checks remain required before
   completing work. Report and resolve findings as
   [Complexity and Fallow](#complexity-and-fallow) says.
