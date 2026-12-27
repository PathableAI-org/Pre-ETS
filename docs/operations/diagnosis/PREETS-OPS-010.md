---
id: PREETS-OPS-010
area: Diagnosis
---

# Tell what made a start fail or that telemetry stopped reaching its collector

## Description

An operator can tell from the process's own output, which works before telemetry has started and without it, which of
three things happened: telemetry failed to start, the application failed to start for another reason, or telemetry
started but cannot deliver to its collector while the application keeps serving. For either failed start, the output
names at least one setting, service, tenant file or other part that failed. When a failure of telemetry and another cause both made
one start fail, telling one of the two is enough.

A deployment runs with telemetry on unless it is turned off, and an operator can tell from the process's own output
when it is off. With telemetry on, a missing collector endpoint, or a malformed collector endpoint or collector
headers, is invalid system configuration, named like any other setting, not a failure of telemetry to start. With
telemetry off, neither setting makes system configuration invalid, and no collector is needed to start.

Telemetry fails to start only when its settings are valid and a part of it, other than the collector, still cannot
start. A service that the start checks answers only when it accepts the harmless request the start makes of it, as
[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) says. With telemetry on, a collector that does not answer when the
process starts fails the start, and counts as a service that failed. Telemetry that started but cannot deliver is
therefore only a collector lost after the start. When the output names a service as what made the start fail, it says
that the startup health check of that service failed. An operator is not promised why the check failed. The output that
tells these outcomes apart, names what failed or gives any detail of the failure never carries a credential, and never the contents of a tenant file.

## Rationale

Telemetry is how an operator usually sees a running deployment, so a failure in telemetry itself, or a failure before
telemetry has started, leaves nothing there to look at. A process that does not start, or that serves while its
telemetry goes nowhere, looks to the operator like a deployment that is silent. Each case needs a different fix: a
telemetry failure to start is fixed in telemetry itself, a failed start with another cause is fixed in the setting or
service that failed, whichever part of the system the setting belongs to, and a collector lost after the start is fixed
where the collector runs, while the application goes on serving unobserved. A collector that does not answer at the
start is the same as any other service the start needs: a new deployment that cannot reach it would serve unobserved
from its first request, so it does not start, and the operator is told which service to look at. An operator who cannot
tell the three apart, or which setting or service failed, cannot say what to change. The name of the service, and that
its check failed, tell the operator where to look. Why the check failed is not promised, so that a start need not sort every failure into a fixed list; whatever detail the process writes can still show it. A deployment with telemetry turned off
is silent too, so an operator who cannot tell that it is off takes it for one whose telemetry is broken. Naming what
failed must not expose the secrets used to reach it.

[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) keeps a container whose start fails from taking traffic; this
expectation adds that the operator can tell which cause it was. [PREETS-OPS-008](PREETS-OPS-008.md) tells a session
store outage apart for each request a running process serves; this expectation covers a session store that stops the
application from starting.

## Sources

- Decision: Maintainer decisions on 2026-12-12, made while planning the operations expectations of the [historical
  documents migration spec](https://github.com/PathableAI-org/Pre-ETS/issues/743) by interview and recorded in that
  spec's In scope and Out of scope. The maintainer accepted the three outcomes an operator tells apart, that they are
  told from the process's own output, which works before telemetry has started and without it, that this expectation
  serves no requirement, and this verification plan's three cases. The maintainer decided against carrying over the
  historical rule that deployed environments never use immediate telemetry export, because export timing is a tuning
  choice, not something an operator relies on.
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
- Decision: Maintainer decisions on 2026-12-22. Telemetry is on unless a setting turns it off, and the output says when
  it is off. With telemetry on, a collector that does not answer at the start fails the start, and the output names it,
  so telemetry that started but cannot deliver covers only a collector lost after the start. This replaces the
  2026-12-13 decision that a collector unreachable from process start is telemetry that started but cannot deliver. A
  missing collector endpoint is invalid system configuration only when telemetry is on, which narrows the 2026-12-20
  decision; with telemetry off, the collector endpoint and the collector headers are ignored. When a service made the
  start fail, the output gives one of four reasons as well as its name: no answer in time, refused credentials, an
  unreadable answer, or a request not accepted for another cause (replaced on 2026-12-26, below).
- Decision: Maintainer decisions on 2026-12-26. When the output names a service as what made the start fail, it says that
  the startup health check of that service failed; why it failed is not promised. This replaces the 2026-12-22 decision that the output
  gives one of four reasons. When more than one setting, service or part of telemetry failed, naming one of them is
  enough.

## Acceptance criteria

1. For each process that fails to start, or whose telemetry cannot deliver to its collector while the application
   serves, an operator can tell from the process's own output alone each of the following that happened: telemetry
   failed to start; the application failed to start for any other cause, including invalid telemetry settings and, with
   telemetry on, a collector that does not answer at the start; or telemetry started but can no longer deliver to its
   collector while the application keeps serving. When the first two both made one start fail, telling one of them is
   enough.
2. When the process's own output tells that telemetry failed to start, an operator can tell from it at least one part
   of telemetry that failed to start.
3. When the process's own output tells that the application failed to start for any other cause, an operator can tell
   from it at least one setting, service or tenant file that failed, the collector included, or, when none is at fault, which
   part of the start failed.
4. No output that tells these outcomes apart, names what failed or gives any detail of the failure carries a credential,
   such as a telemetry header value or a session store password. The output never carries the contents of a tenant file.
5. When the process's own output names a service as what made the start fail, an operator can tell from it that the
   startup health check of that service failed.
6. An operator can tell from the process's own output when a deployment runs with telemetry off. A deployment whose
   operator has not turned telemetry off runs with it on.

## Verification Plan

Check in the local verification mode that reads the process's own output alone, with a recognizable synthetic value set
for the session store password and for the collector headers in each start. With telemetry on, evidence covers a start
with malformed collector headers, a start with no collector endpoint, a start with another setting invalid, a start
with the session store unreachable, a start with the collector unreachable from the start, and a running process whose
collector is then stopped. At least one of these leaves the setting that turns telemetry on or off unset. Evidence also
covers a start with telemetry off and no collector endpoint, which is not a failed start.

It shows, from that output alone, that an operator can tell the failed starts it stages apart from telemetry that
started but cannot deliver; that the output names the setting or service that failed for each failed start, the
telemetry settings among the settings named as invalid system configuration and the collector as the service when it is
unreachable from the start; that it says that the check of each unreachable service failed; that it says when telemetry
is off; and that no staged credential value appears in it. It also shows that no configured service's network address
appears in it, as [PREETS-SECURITY-003](../../requirements/security/PREETS-SECURITY-003.md) requires of application log
output. The check is one-off, with its result recorded in the pull request that delivers it.

Limits: it does not show what a deployed environment captures from process output; telemetry failing to start is not
staged, so the evidence does not show that outcome told apart from the others and gives nothing for the second
criterion; a service that refuses the credentials, gives an answer that cannot be read or does not accept the request
for another cause is not staged, so the evidence does not show that the output for them names the service, says that
its check failed or carries no credential; a failed start for another cause that is neither a setting nor a service is
not staged; a start on which more than one setting, service or part of telemetry fails is not staged; and it is not a
durable test suite.
