---
id: PREETS-OPS-004
area: Deployment
serves:
  - PREETS-INFRA-001
---

# Gate production deployment on test-seam blocking at ingress

## Description

A team applying a change to production infrastructure relies on two gates around it. Before the change is applied, a
policy check of the planned infrastructure rejects any production ingress that would leave test seams unblocked, or
blocked in a way a request could bypass. After the change is applied, the deployment succeeds only when a check
against every deployed production ingress shows test seams blocked there.

## Rationale

The team must not learn from a production request that an infrastructure change exposed test seams. A policy check of
the plan and a check of the deployed ingress catch different failures: a plan can be correct and its deployment wrong,
and a deployed check covers only the routes it probes.

## Sources

- Decision: Maintainer approval on 2026-10-03, recorded with
  [PREETS-INFRA-001](../../requirements/infrastructure/PREETS-INFRA-001.md), established this deployment gate in that
  requirement's Verification Plan. Maintainer direction on 2026-12-11 moved it here, unchanged in meaning, because
  only the team shipping a change notices it.
- Decision: Maintainer decision on 2026-12-12 has this expectation say "test seams" instead of "test routes", matching
  PREETS-INFRA-001; the expectation is unchanged in meaning.

## Acceptance criteria

1. A production infrastructure change whose plan leaves any production ingress without the test-seam block, or with a
   bypassable one, is rejected before it is applied.
2. A production deployment is reported as succeeded only once a check against every deployed production ingress has
   shown test seams blocked before they reach the application; otherwise it is reported as failed.

## Verification Plan

Workflow and policy check of the deployment pipeline configuration must show the policy check ordered before
infrastructure is applied and the deployed ingress check required for deployment success. A policy check run against
a plan with a missing or bypassable test-seam block must show the change rejected. A deployed-environment check must
show a deployment that fails the ingress check reported as failed. The deployment environment and its entry points
remain verification context to supply.
