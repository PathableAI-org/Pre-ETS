---
id: PREETS-OPS-010
area: Diagnosis
---

# Tell where a start failed, or that telemetry stopped reaching its collector

## Description

When a container's start ends in failure, an operator can tell from the process's own output which step of the start
failed, and see the error that step met. The steps an operator can tell apart are all of the following:

- reading the system configuration;
- starting telemetry;
- checking each external service, such as the session store and, with telemetry on, the collector;
- checking the tenant files;
- beginning to serve.

The error may be whatever the language, framework or operating system reports. Its wording, its format and how much it
explains are not promised. When several things are wrong, telling one of them is enough. A start that never ends is
outside this expectation.

An operator can also tell from the process's own output when a running container can no longer deliver telemetry to its
collector, and when a deployment runs with telemetry off. A deployment runs with telemetry on unless it is turned off.
[PREETS-SECURITY-003](../../requirements/security/PREETS-SECURITY-003.md) says what the output never carries, the errors
in it included.

## Rationale

An operator whose deployment does not start has to understand what happened and take the next step. Knowing the step and
the error it met is enough to begin: each step needs a different fix, and the error is what an operator would search for.
Anything more exact, such as which setting, field or component the error is about, would make the application translate the
errors of its language and framework into words this expectation chose, and would stop being true if either were replaced.

Telemetry is how an operator usually sees a running deployment, but a start can fail before telemetry works, so the
process's own output is what is promised. The same error may appear in telemetry too. A deployment that serves while its
telemetry goes nowhere, or with telemetry turned off, looks silent, so the output says which it is.

[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) says what makes a start fail and keeps a container whose start fails from
taking traffic. [PREETS-OPS-008](PREETS-OPS-008.md) tells a session store outage apart for each request a running process
serves.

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
- Decision: Maintainer decisions on 2026-12-27. The output tells which step of a start failed and the error that step
  met, and nothing more exact is promised, so that no custom error translation is needed and the expectation stays true if
  the application is rewritten in another language or framework. This replaces the earlier decisions on naming at least one
  setting, service or part that failed, on telling a failed check of a service in set words, and on telling an invalid
  telemetry setting apart from other failures of a start by name. A start that never ends is outside the expectation. What
  the output never carries is left to PREETS-SECURITY-003.

## Acceptance criteria

1. When a container's start ends in failure, an operator can tell from the process's own output at least one step of the
   start that failed, and see the error that step met.
2. The steps an operator can tell apart are reading the system configuration, starting telemetry, checking each external
   service, checking the tenant files, and beginning to serve.
3. When a running container can no longer deliver telemetry to its collector, an operator can tell so from the process's
   own output.
4. An operator can tell from the process's own output when a deployment runs with telemetry off. A deployment whose
   operator has not turned telemetry off runs with it on.

## Verification Plan

Check in the local verification mode that reads the process's own output alone. With telemetry on, evidence covers a start
with an invalid setting, a start with the session store unreachable, a start with the collector unreachable, a start with a
malformed tenant file, a start that cannot begin to serve because its port is taken, and a running process whose collector
is then stopped. At least one of these leaves the setting that turns telemetry on or off unset. Evidence also covers a
start with telemetry off and no collector endpoint, which is not a failed start.

It shows, from that output alone, that an operator can tell which step failed in each failed start and see an error for it,
that telemetry cannot be delivered, and that telemetry is off. The evidence for PREETS-SECURITY-003 covers what the output
never carries. The check is one-off, with its result recorded in the pull request that delivers it.

Limits: it does not show what a deployed environment captures from process output; telemetry failing to start is not
staged; a start on which more than one step fails is not staged; and it is not a durable test suite.
