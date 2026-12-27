---
title: Startup health checks
---

# Startup health checks: which external services a start checks

System configuration that is valid says nothing about whether a container can reach what its settings name
(SPEC-CONFIG-008). A container can have different permissions or network access from the one it replaces, so each of its
starts also checks every **external service** its system configuration configures, with the **startup health checks**
the root [`GLOSSARY.md`](../../../GLOSSARY.md) defines. How a service is checked and when it has answered is the shared
[health check pipeline](../health_check/pipeline.md)'s to say. This file holds what a start adds to it: which services it
gives, in which order, how long a check may take and what a failed one means. It names no service but the collector, whose
place in the order is its own.

It takes as given what valid system configuration gives each setting and the reply each check ends with, and gives the
services a system configuration configures. The [startup pipeline](pipeline.md) orders the checks, and the
[startup result](result.md) says how a start ends for each set of replies. Each claim's sentence is in the
[claim map](README.md#container-start-claims).

## What the model holds

Each external service has one setting that gives its **address**. A system configuration configures a service exactly
when it gives that setting a value, so a service whose setting no stage uses is not configured, and a new service is
checked as soon as its setting owner says which setting gives its address. The link is here and not in the health check
pipeline, because settings belong to the startup phase.

```alloy
module startup/health_checks
open startup/system_configuration
open health_check/pipeline

one sig ServiceAddresses { addressOf: ExternalService -> one Setting }

fun configuredServices[c: SystemConfiguration]: set ExternalService {
  { v: ExternalService | some c.given[ServiceAddresses.addressOf[v]] }
}
```

## Rules

### Properties

SPEC-START-001, SPEC-START-016, SPEC-START-019, SPEC-START-036 and SPEC-SYS-003 use these properties:

- **What is checked.** A start checks every external service its system configuration configures, and no other. An
  identity provider is never one, because only a tenant file names it. Whether the tenant files parse is the
  [tenant file check](tenant_files.md)'s to say.
- **Two health checks, the collector first.** A start runs the health check twice. The first is given the collector alone,
  or nothing with telemetry off, and the second every other configured service. The second runs only once the first has
  passed, so that a failure of any other service appears in a trace as well (SPEC-START-001). The order is all that sets
  the collector apart: both are the same health check.
- **Any service that did not accept fails the start.** The start tells no error conditions apart itself, because
  PREETS-OPS-010 promises only the step that failed and its error; the error may show which it was.
- **Health check time limit.** Each startup health check has 10 seconds in total, every retry included (SPEC-START-016).
  It is a limit this spec names and not a setting, so every deployment waits as long. It is long enough to retry a service
  that is briefly away and short enough that a failed start is reported soon. Operators would notice how long a start can
  wait. It is kept free to change, not promised, because the value is a starting choice and not a measured one.
- **What a failed check reports.** The process output tells that the check of that service failed, and the error it met,
  as the [startup result](result.md#what-a-start-writes-to-the-process-output) says (SPEC-START-036). What SPEC-SYS-003
  keeps out is taken out of the error before it is written.
- **A hostname may be shown.** The error may hold the service's hostname, which PREETS-SECURITY-003 allows, so an
  operator can see that it was mistyped.
- **A start is judged once.** The checks say whether a service answered when the container started, never that it still
  answers.

### Named examples

SPEC-START-016 and SPEC-START-019: each example is one check during a start, of a service at a valid address. The other
ways a check can end are the [health check pipeline](../health_check/pipeline.md#named-examples)'s examples, and the
examples of what the output never carries (SPEC-SYS-003) are with each service's settings.

| What happens during the check                                    | Answered? |
| ---------------------------------------------------------------- | --------- |
| The service accepts the request on a retry, 9 seconds in         | Yes       |
| A connection opens, and the service sends nothing for 10 seconds | No        |
| The service would accept the request 11 seconds in               | No        |

## Witness

A system configuration that configures one service and not another shows that a start need not check every
service there is.

```alloy
-- SPEC-START-019
run oneServiceConfiguredAndAnotherNot {
  some c: SystemConfiguration | valid[c] and some configuredServices[c] and some ExternalService - configuredServices[c]
} for 2
```

## Limits

- **Scope:** the witness runs for 2, which is enough for one service of each kind it shows.
- **Rules, not models.** The health check time limit (SPEC-START-016), and what is left out of what a start writes
  (SPEC-SYS-003) are properties and named examples, reviewed and not tool-checked, for tests of the code to derive from.
- **Not covered:** whether a service still answers after the start, because this phase ends when the container starts.
