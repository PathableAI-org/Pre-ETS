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

A check ends with one **reply**: the service accepted the request, or one of four reasons it did not.

```alloy
module startup/health_checks
open startup/system_configuration

abstract sig Reply {}
one sig Accepted extends Reply {}
abstract sig FailureReason extends Reply {}
one sig NoAnswerInTime, RefusedCredentials, UnreadableAnswer, RequestNotAccepted extends FailureReason {}

abstract sig ExternalService { address: one Setting }

fun configuredServices[c: SystemConfiguration]: set ExternalService {
  { v: ExternalService | some c.given[v.address] }
}
```

## Rules

### Properties

SPEC-START-002, SPEC-START-004, SPEC-START-005 and SPEC-START-007 use these properties:

- **What is checked.** A start checks every external service its system configuration configures, and no other. Tenant
  files are never checked, so neither is an identity provider, which only a tenant file names; a problem with one tenant
  never stops a start (PREETS-OPS-006).
- **What counts as an answer.** A service has answered only when it accepts a harmless request suited to it, made with
  the container's own settings and credentials. An open connection is not enough: a connection can open to the wrong
  service, or to one that refuses every request that follows. A harmless request leaves nothing changed that a user or
  another container relies on, so a check can run while another deployment serves.
- **Four reasons.** A check that fails has one reason: the service gave no answer in time, refused the credentials, gave
  an answer that cannot be read, or replied but did not accept the request for another cause, such as a service that
  says it is unavailable. PREETS-OPS-010 AC5 promises them, because each points an operator to a different fix.
- **Health check time limit.** Each check has 10 seconds in total, every retry included. It is a limit this spec names
  and not a setting, so every deployment waits as long. It is long enough to retry a service that is briefly away and
  short enough that a failed start is reported soon. Operators would notice how long a start can wait. It is kept free
  to change, not promised, because the value is a starting choice and not a measured one.
- **What a failed check reports.** The process output names the service by its glossary term and gives the one reason.
  It is made of those two things alone and never repeats what the service sent, what the request held or where the
  service is, because each can hold a credential or a network address. That keeps out the credentials PREETS-OPS-010 AC4
  names and the network addresses PREETS-SECURITY-003 AC2 names (SPEC-START-005), and a plain host name too
  (SPEC-START-007). Operators would notice that the host name is missing. Leaving it out is kept free to change, not
  promised, because the service's name and the reason already say where to look, and a later version may show a host
  name.
- **A start is judged once.** The checks say whether a service answered when the container started, never that it still
  answers.

### Named examples

SPEC-START-004: each example is one check, of a service at a valid address. The examples of what the output never
carries (SPEC-START-005 and SPEC-START-007) are in each service's own file, with its settings.

| What happens during the check                                       | Answered? | Reason given         |
| ------------------------------------------------------------------- | --------- | -------------------- |
| The service accepts the request                                     | Yes       |                      |
| The service accepts the request on a retry, 9 seconds in            | Yes       |                      |
| Nothing listens at the address                                      | No        | No answer in time    |
| A connection opens, and the service sends nothing for 10 seconds    | No        | No answer in time    |
| The service would accept the request 11 seconds in                  | No        | No answer in time    |
| The service refuses the credentials                                 | No        | Refused credentials  |
| The service asks for credentials, and none are set                  | No        | Refused credentials  |
| Another kind of service listens there, and its reply makes no sense | No        | Unreadable answer    |
| The service replies that it is unavailable until the check ends     | No        | Request not accepted |
| The service replies that it rejects what the request holds          | No        | Request not accepted |

## Witness

A system configuration that configures one service and not another shows that a start need not check every
service there is.

```alloy
-- SPEC-START-002
run oneServiceConfiguredAndAnotherNot {
  some c: SystemConfiguration | valid[c] and some configuredServices[c] and some ExternalService - configuredServices[c]
} for 2
```

## Limits

- **Scope:** the witness runs for 2, which is enough for one service of each kind it shows.
- **Rules, not models.** What counts as an answer, the health check time limit, which reason a case gets and what the
  process output leaves out (SPEC-START-005 and SPEC-START-007) are properties and named examples, reviewed and not
  tool-checked, for tests of the code to derive from. The model takes the reply a check ends with as given.
- **Not decided here:** how often a check retries within its limit, and which reason is given when its attempts fail for
  different reasons.
- **Not covered:** whether a service still answers after the start, and what a running container reports then
  (PREETS-OPS-011 AC2 and AC3).
