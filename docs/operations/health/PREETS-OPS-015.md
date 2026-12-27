---
id: PREETS-OPS-015
area: Health
---

# Keep serving when the collector is lost

## Description

An operator relies on a lost collector never becoming an outage of the application. When a running container can no longer
deliver telemetry to its collector, for any reason and for however long, the container keeps running and gives each request
the same answer as it would with the collector available, though the answer may take longer. Telemetry that cannot be delivered may be lost.

## Rationale

The collector exists to show how the application is doing. If losing it stopped containers or changed their answers, a
failure of monitoring would take the application away from the people using it. The cost is that the application runs
unobserved until the collector is back, apart from its own process output, in which
[PREETS-OPS-010](../diagnosis/PREETS-OPS-010.md) lets an operator tell that telemetry cannot be delivered.

A start is different: [PREETS-OPS-006](../deployment/PREETS-OPS-006.md) says what a container that cannot reach its collector
when it starts does. [PREETS-OPS-012](../deployment/PREETS-OPS-012.md) says what an orderly stop does with the telemetry the
process still holds.

## Sources

- Decision: Maintainer decision on 2026-12-27. A running container that loses its
  collector keeps serving, for any cause and however long the loss lasts, and telemetry that cannot be delivered may be lost. Answers may take longer meanwhile.

## Acceptance criteria

1. A running container that can no longer deliver telemetry to its collector does not stop because of it, whatever the
   cause and however long it lasts.
2. While it cannot deliver telemetry, the container gives each request the same answer as it would with the collector
   available, though the answer may take longer.

## Verification Plan

A running-application check in the local verification mode. Requests are served with the collector available, then with the
collector stopped, and then with a collector that accepts connections and never replies. Evidence shows that the process
keeps running and that the same requests get the same answers in all three. Limits: the check lasts minutes, so it does
not show an outage of days; that telemetry waiting to be sent cannot use up the container's memory has to be shown from
the limit on how much of it the container holds.
