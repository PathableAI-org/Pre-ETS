---
id: PREETS-OPS-009
area: Diagnosis
---

# Tell why a start failed or telemetry stopped reaching its collector

## Description

An operator can tell from the process's own output, which works before telemetry has started and without it, which one
of three things happened: telemetry failed to start, the application failed to start for another reason, or telemetry
started but cannot deliver to its collector while the application keeps serving. When telemetry fails to start, the
operator can tell why. When the application fails to start for another reason, such as its system configuration or
its session store, the operator can tell which one.

## Rationale

Telemetry is how an operator usually sees a running deployment, so a failure in telemetry itself, or a failure before
telemetry has started, leaves nothing there to look at. A process that does not start, or that serves while its
telemetry goes nowhere, looks to the operator like a deployment that is silent. Each case needs a different fix: a
telemetry failure is fixed in how telemetry is set up, a failed start with another cause is fixed in what that cause
names, and a collector that cannot be reached is fixed where the collector runs, while the application goes on serving
unobserved. An operator who cannot tell the three apart, or the cause within the first two, cannot say what to change.

[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) keeps a deployment whose system configuration fails to parse from
taking traffic; this expectation adds that the operator can tell that this was the cause.
[PREETS-OPS-008](PREETS-OPS-008.md) tells a session store outage apart for each request a running process serves;
this expectation covers a session store that stops the application from starting.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning the operations expectations of the
  [historical documents migration spec](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview and
  recorded in that spec's In scope and Out of scope. The maintainer accepted the three outcomes an operator tells
  apart, that they are told from the process's own output, which works before telemetry has started and without it,
  that this expectation serves no requirement, and this verification plan. The maintainer decided against carrying
  over the historical rule that deployed environments never use immediate telemetry export, because export timing is
  a tuning choice, not something an operator relies on.

## Acceptance criteria

1. For each process that fails to start, or whose telemetry cannot deliver to its collector while the application
   serves, an operator can tell from the process's own output alone which one of the following happened: telemetry
   failed to start; the application failed to start for a cause other than telemetry; or telemetry started but cannot
   deliver to its collector while the application keeps serving.
2. When telemetry failed to start, an operator can tell from the process's own output why it failed.
3. When the application failed to start for a cause other than telemetry, an operator can tell from the process's own
   output which cause, such as the system configuration or the session store.

## Verification Plan

Check in the local verification mode that reads the process's own output alone. Evidence covers a start with
telemetry that cannot be set up, a start that fails for another reason, and a running process whose collector is then
stopped. It shows that an operator can tell the three cases apart from that output alone, why telemetry failed to
start, and which cause stopped the other start. The check is one-off, with its result recorded in the pull request
that delivers it. Limits: it does not show what a deployed environment captures from process output; and it is not a
durable test suite.
