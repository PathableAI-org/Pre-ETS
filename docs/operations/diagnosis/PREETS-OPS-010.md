---
id: PREETS-OPS-010
area: Diagnosis
---

# Tell why a start failed or telemetry stopped reaching its collector

## Description

An operator can tell from the process's own output, which works before telemetry has started and without it, which of
three things happened: telemetry failed to start, the application failed to start for another reason, or telemetry
started but cannot deliver to its collector while the application keeps serving. For either failed start, the output
names the setting, the service or other part that failed. A missing or malformed telemetry setting is invalid system
configuration, named like any other setting, not a failure of telemetry to start: telemetry fails to start only when its
settings are valid and a part of it still cannot start. A collector that cannot be reached from the moment the process
starts is telemetry that started but cannot deliver. The output that tells these outcomes apart or
names what failed never carries a credential.

## Rationale

Telemetry is how an operator usually sees a running deployment, so a failure in telemetry itself, or a failure before
telemetry has started, leaves nothing there to look at. A process that does not start, or that serves while its
telemetry goes nowhere, looks to the operator like a deployment that is silent. Each case needs a different fix: a
telemetry failure to start is fixed in telemetry itself, a failed start with another cause is fixed in the setting or
service that failed, whichever part of the system the setting belongs to, and a collector that cannot be reached is
fixed where the collector runs, while the application goes on serving unobserved. An operator who cannot tell the three
apart, or which setting or service failed, cannot say what to change. Naming what failed must not expose the secrets
used to reach it.

[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) keeps a deployment whose system configuration fails to parse from
taking traffic; this expectation adds that the operator can tell that this was the cause.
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
  [#713](https://github.com/PathableAI-org/Pre-ETS/issues/713), in answer to its operations review. The output names the
  setting or the service that failed, rather than one of a fixed list of causes, and the verification plan stages two
  causes other than telemetry. A missing or malformed telemetry setting is a failure of telemetry to start (replaced on
  2026-12-20, below), and a collector unreachable from process start is telemetry that started but cannot deliver. When
  no setting or service is at fault, the output names which part of telemetry, or of the start, failed. The output that
  tells these outcomes apart or names what failed carries no credential, such as a telemetry header value or a session
  store password; the rule covers that diagnostic output only.
- Decision: Maintainer decision on 2026-12-20. A missing or malformed telemetry setting, such as the collector's
  address, is invalid system configuration and is named like any other setting, with no separate telemetry outcome.
  Telemetry failing to start means a part of telemetry could not start although its settings are valid. This replaces
  the 2026-12-13 decision that a missing or malformed telemetry setting is a failure of telemetry to start. The
  maintainer accepted that the verification plan then stages no case of telemetry failing to start, so the second
  criterion and that outcome of the first have no planned evidence until such a case can be staged.

## Acceptance criteria

1. For each process that fails to start, or whose telemetry cannot deliver to its collector while the application
   serves, an operator can tell from the process's own output alone each of the following that happened: telemetry
   failed to start; the application failed to start for any other cause, a missing or malformed telemetry setting
   included; or telemetry started but cannot deliver to its collector while the application keeps serving, including
   when the collector cannot be reached from the moment the process starts.
2. When telemetry failed to start, an operator can tell from the process's own output which part of telemetry failed to
   start.
3. When the application failed to start for any other cause, an operator can tell from the process's own output which
   setting or service failed or, when neither is at fault, which part of the start failed.
4. No output that tells these outcomes apart or names what failed carries a credential, such as a telemetry header
   value or a session store password.

## Verification Plan

Check in the local verification mode that reads the process's own output alone. Evidence covers a start with a malformed
telemetry setting, a start with another setting invalid, a start with the session store unreachable, and a running
process whose collector is then stopped. It shows that an operator can tell apart, from that output alone, the two
failed starts it stages from telemetry that started but cannot deliver, that the output names the setting or service
that failed for each failed start, the malformed telemetry setting among the settings named as invalid system
configuration, and that no credential configured for the process appears in that output. The check is one-off, with its
result recorded in the pull request that delivers it. Limits: it does not show what a deployed environment captures from
process output; telemetry failing to start is not staged, so the evidence does not show that outcome told apart from the
others and gives nothing for the second criterion; a collector unreachable from process start, and a failed start for
another cause that is neither a setting nor a service, are not staged; and it is not a durable test suite.
