---
title: Startup health checks
---

# Startup health checks: when an external service has answered a start

System configuration that is valid says nothing about whether a container can reach what its settings name
(SPEC-CONFIG-008). A container can have different permissions or network access from the one it replaces, so each of its
starts also checks every **external service** its system configuration configures, with the **startup health checks**
the root [`GLOSSARY.md`](../../../GLOSSARY.md) defines. This shared model is what every such check has in common: which
services a start checks, what counts as an answer, how long a check may take and what a failed one reports. It names no
service. Each setting owner whose settings say where a service is contributes that service, and the harmless request its
check makes, in its own file.

It takes as given what valid system configuration gives each setting, and gives the services a system configuration
configures and the replies a check can end with. The [startup pipeline](pipeline.md) orders the checks, and the
[startup result](result.md) says how a start ends for each set of replies. Each claim's sentence is in the
[claim map](README.md#container-start-claims).

## What the model holds

Each external service has one setting that gives its **address**. A system configuration configures a service exactly
when it gives that setting a value, so a service whose setting no stage uses is not configured, and a new service is
checked as soon as its setting owner contributes it.

A check ends with one **reply**: the service accepted the request, or it did not, whatever the cause.

```alloy
module startup/health_checks
open startup/system_configuration

abstract sig Reply {}
one sig Accepted extends Reply {}
one sig NotAccepted extends Reply {}

abstract sig ExternalService { address: one Setting }

fun configuredServices[c: SystemConfiguration]: set ExternalService {
  { v: ExternalService | some c.given[v.address] }
}
```

## Rules

### Properties

SPEC-START-014, SPEC-START-016, SPEC-START-019, SPEC-START-021, SPEC-START-022 and SPEC-START-023 use these properties:

- **What is checked.** A start checks every external service its system configuration configures, and no other. Tenant
  files are never checked, so neither is an identity provider, which only a tenant file names; a problem with one tenant
  never stops a start (SPEC-START-014).
- **What counts as an answer.** A service has answered only when it accepts a harmless request suited to it, made with
  the container's own settings and credentials. An open connection is not enough: a connection can open to the wrong
  service, or to one that refuses every request that follows. A harmless request leaves nothing changed that a user or
  another container relies on, so a check can run while another deployment serves.
- **Any other end is a failed check.** A service that gives no answer in time, that the connection cannot be made to or
  verified as the one its address names, that refuses the credentials, or that replies in any other way has not accepted
  the request. The start tells none of these apart, because PREETS-OPS-010 promises only that the check failed; the
  detail it logs may show which it was.
- **Health check time limit.** Each check has 10 seconds in total, every retry included (SPEC-START-016). It is a limit this spec names
  and not a setting, so every deployment waits as long. It is long enough to retry a service that is briefly away and
  short enough that a failed start is reported soon. Operators would notice how long a start can wait. It is kept free
  to change, not promised, because the value is a starting choice and not a measured one.
- **What a failed check reports.** The process output names the service by its glossary term, says that its startup
  health check failed, and gives the detail of the failure, such as its stack trace. An error can repeat what the service
  sent, what the request held or where the service is, so the detail is written only with every credential, IP address
  and port taken out (PREETS-OPS-010 AC4, PREETS-SECURITY-003 AC2). That holds for what a library logs or traces
  during the check too, in the process output and through telemetry, and for everything else written about a failed
  start (SPEC-START-022). The detail is application log output, so it holds none of the other values PREETS-SECURITY-003
  keeps out either, such as the container's own host name, a process ID or an executable path.
- **No hostname in the start's own report.** The start takes the service's hostname, and the rest of its address, out of
  what it reports itself, the detail included (SPEC-START-023). What a library logs or traces may hold a hostname, which
  PREETS-SECURITY-003 allows. Operators would notice that the hostname is missing. Leaving it out is kept free to change,
  not promised, because the service's name already says where to look, and a later version may show a hostname.
- **A start is judged once.** The checks say whether a service answered when the container started, never that it still
  answers.

### Named examples

SPEC-START-016 and SPEC-START-019: each example is one check, of a service at a valid address. The examples of what the output never
carries (SPEC-START-022 and SPEC-START-023) are in each service's own file, with its settings.

| What happens during the check                                                      | Answered? |
| ---------------------------------------------------------------------------------- | --------- |
| The service accepts the request                                                    | Yes       |
| The service accepts the request on a retry, 9 seconds in                           | Yes       |
| Nothing listens at the address                                                     | No        |
| The service cannot be verified as the one its address names                        | No        |
| A connection opens, and the service sends nothing for 10 seconds                   | No        |
| The service would accept the request 11 seconds in                                 | No        |
| The service refuses the credentials                                                | No        |
| The service asks for credentials, and none are set                                 | No        |
| Another kind of service listens there, and its reply makes no sense                | No        |
| The service replies that it is unavailable until the check ends                    | No        |
| The service replies that it rejects what the request holds                         | No        |
| The service accepts a request made with other credentials than the container's own | No        |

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
- **Rules, not models.** What counts as an answer, the health check time limit (SPEC-START-016), that no tenant file is read
  (SPEC-START-014), and what is left out of what a start writes (SPEC-START-022 and SPEC-START-023) are properties and named examples, reviewed and not
  tool-checked, for tests of the code to derive from. The model takes the reply a check ends with as given.
- **Not decided here:** how often a check retries within its limit.
- **Not covered:** whether a service still answers after the start, and whether a running container reports that it is
  ready then (PREETS-OPS-011 AC2 and AC3), because this phase ends when the container starts.
