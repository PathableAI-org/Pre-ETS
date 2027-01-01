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

## Acceptance criteria

1. When a container's start ends in failure, an operator can tell from the process's own output at least one step of the
   start that failed, and see the error that step met.
2. The steps an operator can tell apart are reading the system configuration, starting telemetry, checking each external
   service, checking the tenant files, and beginning to serve.
3. When a running container can no longer deliver telemetry to its collector, an operator can tell so from the process's
   own output.
4. An operator can tell from the process's own output when a deployment runs with telemetry off. A deployment whose
   operator has not turned telemetry off runs with it on.
