# Drift review

This is the drift file the `pathable-engineering` `drift-review` skill reads. The skill holds the procedure, the core
categories, the finding fields and the issue format; this file holds what is specific to Pre-ETS. Links are relative
to `.agents/`. A weekly cloud scheduled task runs the skill against the default branch.

## Areas

Each area names its owning documents and its paths as Git pathspecs relative to the repository root, so
`git log <sha>..HEAD -- <paths>` measures its churn. Paths include the area's tests and owning documents. An area may
share a document with another. When code moves or a new owning document appears, update this list in the same pull
request.

### `session-store`

The `SessionService`, its Redis record, and the opaque reference.

- Owners: [session lifetime](../docs/spec/session_lifetime/README.md),
  [session requirements](../docs/requirements/session/),
  [session state and domain persistence](../packages/backend/AGENTS.md#session-state-and-domain-persistence),
  [session store outage diagnosis](../docs/operations/diagnosis/PREETS-OPS-008.md),
  [session store readiness](../docs/operations/health/PREETS-OPS-011.md),
  [existing verification signals](verification-harness.md#existing-verification-signals)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/spec/session_lifetime`
  - `docs/requirements/session`
  - `docs/operations/diagnosis/PREETS-OPS-008.md`
  - `docs/operations/health/PREETS-OPS-011.md`
  - `packages/backend/AGENTS.md`
  - `packages/frontend-services/src/session.ts`
  - `packages/frontend-services/src/session`
  - `packages/frontend-services/src/opaque-token.ts`
  - `packages/frontend-services/tests/lib/session*.test.ts`
  - `packages/frontend-services/tests/integration/session-redis*.test.ts`
  - `packages/frontend-services/tests/helpers/session.ts`
  - `packages/frontend-services/tests/helpers/redis.ts`

### `entry-protection`

The default protection gate, protected Server Actions, and the access-denial responses.

- Owners: [session admission](../docs/spec/session_admission/README.md),
  [session requirements](../docs/requirements/session/),
  [existing verification signals](verification-harness.md#existing-verification-signals)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/spec/session_admission`
  - `docs/requirements/session`
  - `packages/frontend-services/src/next/protection.ts`
  - `packages/frontend-services/src/next/session.ts`
  - `packages/frontend-services/src/next/handler.ts`
  - `packages/frontend-services/src/next/request.ts`
  - `packages/frontend-services/src/next/cookies.ts`
  - `packages/frontend/src/proxy.ts`
  - `packages/frontend/src/app/layout.tsx`
  - `packages/frontend/src/app/forbidden.tsx`
  - `packages/frontend/src/app/(app)/layout.tsx`
  - `packages/frontend/src/app/(app)/page.tsx`
  - `packages/frontend/src/app/(app)/actions.ts`
  - `packages/frontend/src/app/(app)/session-request.ts`
  - `packages/frontend/src/features/access-responses.ts`
  - `packages/frontend/src/features/access-responses`
  - `packages/frontend/src/features/session-reference.ts`
  - `packages/frontend/src/features/session-reference`
  - `packages/frontend/src/features/history-protection.ts`
  - `packages/frontend/src/features/history-protection`
  - `packages/frontend-services/tests/unit/protection.test.ts`
  - `packages/frontend-services/tests/unit/reference-session-enforcement.test.ts`
  - `packages/frontend-services/tests/integration/protection-redis.test.ts`
  - `packages/frontend/tests/unit/proxy.test.ts`
  - `packages/frontend/tests/unit/reference-session-enforcement.test.ts`
  - `tests/bdd/requirements/default-entry-protection.feature`
  - `tests/bdd/requirements/expiration-protection.feature`

### `authentication`

OIDC login, callback, freshness, and the authentication transaction.

- Owners: [sign-in](../docs/spec/sign_in/README.md), [session requirements](../docs/requirements/session/),
  [authentication-time evidence diagnosis](../docs/operations/diagnosis/PREETS-OPS-002.md),
  [existing verification signals](verification-harness.md#existing-verification-signals)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/spec/sign_in`
  - `docs/requirements/session`
  - `docs/operations/diagnosis/PREETS-OPS-002.md`
  - `packages/frontend-services/src/authentication.ts`
  - `packages/frontend-services/src/authentication`
  - `packages/frontend-services/src/config/authentication.ts`
  - `packages/frontend-services/src/next/login.ts`
  - `packages/frontend-services/src/next/callback.ts`
  - `packages/frontend/src/app/auth`
  - `packages/frontend/src/app/login-unavailable`
  - `packages/frontend-services/tests/lib/authentication*.test.ts`
  - `packages/frontend-services/tests/unit/authentication-entry*.test.ts`
  - `packages/frontend-services/tests/integration/authentication-redis.test.ts`
  - `packages/frontend-services/tests/helpers/authentication.ts`
  - `packages/frontend/tests/unit/authentication-*.test.ts`
  - `tests/bdd/requirements/authentication-public-resources.feature`
  - `tests/bdd/requirements/tenant-oidc-*.feature`
  - `tests/bdd/requirements/fresh-oidc-recovery.feature`
  - `tests/bdd/steps/authentication.ts`
  - `tests/bdd/steps/fresh-recovery.ts`

### `session-coordination`

Cross-tab activity, expiration, logout, and recovery in the browser, and the coordination Route Handlers.

- Owners: [session lifetime](../docs/spec/session_lifetime/README.md),
  [session requirements](../docs/requirements/session/),
  [existing verification signals](verification-harness.md#existing-verification-signals)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/spec/session_lifetime`
  - `docs/requirements/session`
  - `packages/frontend/src/features/session-coordination.ts`
  - `packages/frontend/src/features/session-coordination`
  - `packages/frontend/src/features/coordination-fixtures.ts`
  - `packages/frontend/src/features/coordination-fixtures`
  - `packages/frontend/src/providers`
  - `packages/frontend/src/shared/session-recovery.ts`
  - `packages/frontend/src/shared/session-recovery`
  - `packages/frontend/src/app/session`
  - `packages/frontend/src/app/(app)/coordination`
  - `packages/frontend-services/src/next/coordination.ts`
  - `packages/frontend-services/src/next/coordination-snapshot.ts`
  - `packages/frontend/tests/unit/session-coordination.test.ts`
  - `packages/frontend-services/tests/unit/coordination.test.ts`
  - `packages/frontend-services/tests/integration/coordination-redis.test.ts`
  - `tests/bdd/requirements/session-tab-coordination.feature`
  - `tests/bdd/requirements/expired-*.feature`
  - `tests/bdd/steps/session-coordination.ts`
  - `tests/bdd/steps/expiration.ts`
  - `tests/bdd/steps/expired-recovery.ts`

### `tenant`

Tenant selection, configuration files, effective session policy, and tenant failure mapping.

- Owners: [tenant resolution](../docs/spec/tenant_resolution/README.md),
  [tenant requirements](../docs/requirements/tenant/),
  [tenant configuration source diagnosis](../docs/operations/diagnosis/PREETS-OPS-001.md),
  [unknown tenant diagnosis](../docs/operations/diagnosis/PREETS-OPS-007.md),
  [tenant configuration change](../docs/operations/deployment/PREETS-OPS-005.md),
  [existing verification signals](verification-harness.md#existing-verification-signals)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/spec/tenant_resolution`
  - `docs/requirements/tenant`
  - `docs/operations/diagnosis/PREETS-OPS-001.md`
  - `docs/operations/diagnosis/PREETS-OPS-007.md`
  - `docs/operations/deployment/PREETS-OPS-005.md`
  - `packages/frontend-services/src/tenant.ts`
  - `packages/frontend-services/src/tenant`
  - `packages/frontend-services/src/config/tenant-resolution.ts`
  - `packages/frontend-services/src/request-host.ts`
  - `packages/frontend-services/src/next/tenant.ts`
  - `packages/frontend-services/src/next/tenant-failure.ts`
  - `packages/frontend/src/app/tenant-context.ts`
  - `packages/frontend/src/app/%5Ftest/tenant-config`
  - `fixtures/tenant-config`
  - `packages/frontend-services/tests/lib/tenant*.test.ts`
  - `packages/frontend-services/tests/unit/tenant-*.ts`
  - `tests/bdd/requirements/tenant-context.feature`
  - `tests/bdd/requirements/tenant-failures.feature`
  - `tests/bdd/requirements/tenant-resolution.feature`
  - `tests/bdd/steps/tenant.ts`

### `observability`

Server OpenTelemetry startup and export, browser tracing, and redaction.

- Owners: [telemetry conventions](verification-harness.md#telemetry-conventions),
  [start and telemetry failure diagnosis](../docs/operations/diagnosis/PREETS-OPS-010.md),
  [telemetry delivery on an orderly stop](../docs/operations/deployment/PREETS-OPS-012.md),
  [frontend-services guidance](../packages/frontend-services/AGENTS.md)
- Paths:
  - `.agents/verification-harness.md`
  - `docs/operations/diagnosis/PREETS-OPS-010.md`
  - `docs/operations/deployment/PREETS-OPS-012.md`
  - `packages/frontend-services/AGENTS.md`
  - `packages/frontend-services/src/observability.ts`
  - `packages/frontend-services/src/observability`
  - `packages/frontend-services/src/config/otel.ts`
  - `packages/frontend-services/src/next/browser-tracing.ts`
  - `packages/frontend/src/shared/browser-tracing.ts`
  - `packages/frontend/src/shared/browser-tracing`
  - `packages/frontend/src/instrumentation.ts`
  - `packages/frontend/src/instrumentation-client.ts`

### `runtime-config`

The frontend-services runtime, startup configuration, and its public entries.

- Owners: [frontend-services configuration](../packages/frontend-services/AGENTS.md#configuration),
  [frontend-services guidance](../packages/frontend-services/AGENTS.md)
- Paths:
  - `packages/frontend-services/AGENTS.md`
  - `packages/frontend-services/src/runtime.ts`
  - `packages/frontend-services/src/production-runtime.ts`
  - `packages/frontend-services/src/config.ts`
  - `packages/frontend-services/src/index.ts`
  - `packages/frontend-services/src/next.ts`
  - `packages/frontend-services/tests/lib/config.test.ts`

### `onsite-domain`

The backend service, shared domain schemas, migrations, and the onsite feature that consumes them.

- Owners: [session state and domain persistence](../packages/backend/AGENTS.md#session-state-and-domain-persistence),
  [backend guidance](../packages/backend/AGENTS.md), [domain guidance](../packages/domain/AGENTS.md),
  [on-site job coaching requirements](../docs/requirements/on-site-job-coaching/),
  [data input requirements](../docs/requirements/data-input/),
  [local backend data store](../docs/operations/environments/PREETS-OPS-003.md)
- Paths:
  - `docs/requirements/on-site-job-coaching`
  - `docs/requirements/data-input`
  - `docs/operations/environments/PREETS-OPS-003.md`
  - `packages/backend`
  - `packages/domain`
  - `packages/frontend/src/features/onsite.ts`
  - `packages/frontend/src/features/onsite`
  - `packages/frontend/src/app/%5Ftest/onsite`
  - `packages/frontend/tests/unit/onsite-*.test.ts`
  - `tests/bdd/requirements/onsite-prototype.feature`
  - `tests/bdd/smoke`

### `requirements-bdd`

The shared BDD harness and steps, and the traceability between tests and the spec claims, or the
requirements, they cite.

- Owners: [authoring requirements BDD](skills/requirements-bdd-author/SKILL.md),
  [reviewing requirements BDD](skills/requirements-bdd-review/SKILL.md),
  [scaffolding requirements BDD](skills/requirements-bdd-scaffold/SKILL.md), [BDD commands](../features/README.md),
  [where tests live and what they cite](planning.md#tests)
- Paths:
  - `.agents/planning.md`
  - `.agents/skills/requirements-bdd-author`
  - `.agents/skills/requirements-bdd-review`
  - `.agents/skills/requirements-bdd-scaffold`
  - `features`
  - `cucumber.mjs`
  - `cucumber.smoke.mjs`
  - `tests/bdd/support`
  - `tests/bdd/steps/http.ts`
  - `tests/bdd/steps/presentation.ts`
  - `tests/bdd/steps/README.md`
  - `tests/claims.md`

## Categories

Pre-ETS adds no categories. It sets the rules two core categories use:

- **module-ownership**: the [module boundaries](../AGENTS.md#module-boundaries) rule that
  Fallow does not enforce. The packages that share behavior are frontend-services and the Next app (cookies, cache
  headers and host handling).
- **complexity**: judged by
  [module boundaries](../AGENTS.md#module-boundaries): no abstraction without a current consumer.
- **test-meaningfulness**: judged by the `pathable-engineering` `review-evidence` skill.

## Context-only tools

Fallow, lint and typecheck.

## Label

ask

## Extra rules

- An exception can be approved by the owning document or `AGENTS.md`.
- The review does not review requirements or delivery plans.
- Follow the [public-source attribution](../docs/requirements/README.md#public-source-attribution) rule: never name a
  partner or client in any issue, comment or report.
