---
id: PREETS-OPS-010
area: Diagnosis
---

# Tell why a start failed or telemetry stopped reaching its collector

## Description

An operator can tell from the process's own output, which works before telemetry has started and without it, which of
three things happened: telemetry failed to start, the application failed to start for another reason, or telemetry
started but cannot deliver to its collector while the application keeps serving. For either failed start, the output
names the setting, the service or other part that failed.

A deployment runs with telemetry on or off. With telemetry on, a missing collector endpoint, or a malformed collector
endpoint or collector headers, is invalid system configuration, named like any other setting, not a failure of
telemetry to start. With telemetry off, neither setting makes system configuration invalid, and no collector is needed
to start. Telemetry fails to start only when its settings are valid and a part of it, other than the collector, still
cannot start. With telemetry on, a collector that cannot be reached when the process starts, or that refuses its
telemetry then, fails the start, and the output names the collector as the service that failed. Telemetry that started
but cannot deliver is therefore only a collector lost after the start. The output that tells these outcomes apart or
names what failed never carries a credential.

## Rationale

Telemetry is how an operator usually sees a running deployment, so a failure in telemetry itself, or a failure before
telemetry has started, leaves nothing there to look at. A process that does not start, or that serves while its
telemetry goes nowhere, looks to the operator like a deployment that is silent. Each case needs a different fix: a
telemetry failure to start is fixed in telemetry itself, a failed start with another cause is fixed in the setting or
service that failed, whichever part of the system the setting belongs to, and a collector lost after the start is fixed
where the collector runs, while the application goes on serving unobserved. A collector that cannot be reached at the
start is the same as any other service the start needs: a new deployment that cannot reach it would serve unobserved
from its first request, so it does not start, and the operator is told which service to look at. An operator who cannot
tell the three apart, or which setting or service failed, cannot say what to change. Naming what failed must not expose
the secrets used to reach it.

[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) keeps a deployment whose system configuration fails to parse, or that
fails a startup health check, from taking traffic; this expectation adds that the operator can tell which was the cause.
[PREETS-OPS-008](PREETS-OPS-008.md) tells a session store outage apart for each request a running process serves;
this expectation covers a session store that stops the application from starting.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning the operations expectations of the
  [historical documents migration spec](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview and
  recorded in that spec's In scope and Out of scope. The maintainer accepted the three outcomes an operator tells
  apart, that they are told from the process's own output, which works before telemetry has started and without it,
  that this expectation serves no requirement, and this verification plan's three cases. The maintainer decided
  against carrying over the historical rule that deployed environments never use immediate telemetry export, because
  export timing is a tuning choice, not something an operator relies on.
- Decision: Maintainer decisions on 2026-12-13, made while delivering this expectation for
  [#713](https://github.com/PathableAI-org/Pre-ETS/issues/713), in answer to its operations review. The output names
  the setting or the service that failed, rather than one of a fixed list of causes, and the verification plan stages
  two causes other than telemetry. A missing or malformed telemetry setting is a failure of telemetry to start
  (replaced on 2026-12-20, below), and a collector unreachable from process start is telemetry that started but cannot
  deliver (replaced on 2026-12-22, below). When no setting or service is at fault, the output names which part of
  telemetry, or of the start, failed. The output that tells these outcomes apart or names what failed carries no
  credential, such as a telemetry header value or a session store password; the rule covers that diagnostic output
  only.
- Decision: Maintainer decision on 2026-12-20. A missing or malformed telemetry setting, such as the collector's
  address, is invalid system configuration and is named like any other setting, with no separate telemetry outcome.
  Telemetry failing to start means a part of telemetry could not start although its settings are valid. This replaces
  the 2026-12-13 decision that a missing or malformed telemetry setting is a failure of telemetry to start. The
  maintainer accepted that the verification plan then stages no case of telemetry failing to start, so the second
  criterion and that outcome of the first have no planned evidence until such a case can be staged.
- Decision: Maintainer decisions on 2026-12-22. Telemetry can be turned on or off by a setting. With telemetry on, a
  collector that cannot be reached at the start, or that refuses the telemetry sent then, fails the start, and the
  output names it, so telemetry that started but cannot deliver covers only a collector lost after the start. This
  replaces the 2026-12-13 decision that a collector unreachable from process start is telemetry that started but cannot
  deliver. A missing collector endpoint is invalid system configuration only when telemetry is on, which narrows the
  2026-12-20 decision; with telemetry off, the collector endpoint and the collector headers are ignored.

## Acceptance criteria

1. For each process that fails to start, or whose telemetry cannot deliver to its collector while the application
   serves, an operator can tell from the process's own output alone each of the following that happened: telemetry
   failed to start; the application failed to start for any other cause, including invalid telemetry settings and, with
   telemetry on, a collector that cannot be reached at the start or refuses the telemetry sent then; or telemetry
   started but can no longer deliver to its collector while the application keeps serving.
2. When telemetry failed to start, an operator can tell from the process's own output which part of telemetry failed to
   start.
3. When the application failed to start for any other cause, an operator can tell from the process's own output which
   setting or service failed, the collector included, or, when neither is at fault, which part of the start failed.
4. No output that tells these outcomes apart or names what failed carries a credential, such as a telemetry header
   value or a session store password.

## Verification Plan

Check in the local verification mode that reads the process's own output alone. With telemetry on, evidence covers a
start with a malformed telemetry setting, a start with no collector endpoint, a start with another setting invalid, a
start with the session store unreachable, a start with the collector unreachable from the start, and a running process
whose collector is then stopped. It also covers a start with telemetry off and no collector endpoint, which is not a
failed start. It shows that an operator can tell apart, from that output alone, the failed starts it stages from
telemetry that started but cannot deliver, that the output names the setting or service that failed for each failed
start, the telemetry settings among the settings named as invalid system configuration and the collector as the service
when it is unreachable from the start, and that no credential configured for the process appears in that output. The
check is one-off, with its result recorded in the pull request that delivers it. Limits: it does not show what a
deployed environment captures from process output; telemetry failing to start is not staged, so the evidence does not
show that outcome told apart from the others and gives nothing for the second criterion; a collector that answers but
refuses the telemetry, and a failed start for another cause that is neither a setting nor a service, are not staged; and
it is not a durable test suite.
