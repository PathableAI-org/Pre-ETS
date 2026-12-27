---
title: Health check pipeline
---

# Health check pipeline: which external services answer

A health check asks each **external service** it is given whether it answers, and reports what each one replied. This
shared model is what every health check has in common, whoever runs it and whichever services it is given. It names no
service and no stage that runs it.

It takes as given a set of external services, the settings and credentials to reach each with, and a health check time
limit. It gives a report: one reply for each service.

## The pipeline

Each service given goes through the first two stages on its own, and the report gathers what they gave.

| Stage                     | Needs                 | Gives                | Fails with | Note                                                                      |
| ------------------------- | --------------------- | -------------------- | ---------- | ------------------------------------------------------------------------- |
| Make the harmless request | A service to check    | What the service did | never      | Ends at the time limit at the latest; no answer by then is an outcome too |
| Judge what came back      | What the service did  | The service's reply  | never      | The service's own definition says what it accepts                         |
| Report                    | Every service's reply | The report           | never      | Holds one reply for each service given, and none for any other            |

No stage fails: a service that does not answer is a reply, not a failure of the health check. So a health check always
ends with a report, and only whoever runs it says what the report means.

## What an external service defines

A health check knows how to ask any external service because each one defines the same three things, in its own file:

- **Its harmless request:** one suited to the service, which changes nothing anyone relies on
  ([harmless request](../../../GLOSSARY.md)).
- **What it accepts:** which answer to that request shows that the service does what Pre-ETS needs of it.
- **Its error conditions:** the ways its request can end without being accepted. They belong to the service. The pipeline
  reads none of them, so a service can have any, and change them, without a change here.

## What the model holds

A check of one service ends with one **reply**: the service accepted the request, or it did not, whatever the cause. The
model leaves free what every service would reply, and the **report** says what a health check makes of it. A health check
**passes** when its report says that every service it was given accepted. A health check given no service passes.

```alloy
module health_check/pipeline

abstract sig ExternalService {}

abstract sig Reply {}
one sig Accepted extends Reply {}
one sig NotAccepted extends Reply {}

fun report[given: set ExternalService, reply: ExternalService -> Reply]: ExternalService -> Reply {
  given <: reply
}

fun notAccepting[given: set ExternalService, reply: ExternalService -> Reply]: set ExternalService {
  { v: given | report[given, reply][v] != Accepted }
}

pred healthCheckPasses[given: set ExternalService, reply: ExternalService -> Reply] {
  no notAccepting[given, reply]
}
```

## Claims

SPEC-HEALTH-001: whoever runs a health check decides what it means from the report alone, so a service left out of the
report would look like one that was never given, and nobody would learn that it did not answer. A report that held only
the services that did not accept, or one on a service that was not given, fails this check.

```alloy
-- SPEC-HEALTH-001
check everyServiceGivenHasOneReply {
  all reply: ExternalService -> one Reply, given: set ExternalService {
    all v: given | one report[given, reply][v]
    report[given, reply].Reply in given
  }
} for 3
```

SPEC-HEALTH-002: a service that is down must not hide whether another answers, or whoever reads the report would mend one
service only to find the next. The check gives one health check two worlds in which a service replies the same and the
others need not. A health check that stopped at the first service that did not accept fails it.

```alloy
-- SPEC-HEALTH-002
check noServiceChangesTheReplyOfAnother {
  all r1, r2: ExternalService -> one Reply, given: set ExternalService, v: given |
    r1[v] = r2[v] implies report[given, r1][v] = report[given, r2][v]
} for 3
```

## Rules

### Properties

- **What counts as an answer.** A service has answered only when it accepts its harmless request, made with the
  container's own settings and credentials. An open connection is not enough: a connection can open to the wrong service,
  or to one that refuses every request that follows. A harmless request changes nothing anyone relies on, so a check can
  run while any container serves.
- **Any other end is not accepted.** A service that gives no answer in time, that the connection cannot be made to or
  verified as the one its address names, that refuses the credentials, or that replies in any other way has not accepted
  the request. An unexpected error during a check is that service's reply, not accepted.
- **Time limit.** The check of each service ends within the health check time limit, every retry included.
- **Each service on its own.** Each service has the whole time limit to itself, so a slow one takes no time from another
  (SPEC-HEALTH-002).
- **The error goes with the reply.** The report holds, for a service that did not accept, the error its check met. An error
  can repeat what the service sent, what the request held or where the service is, so whoever writes it out takes out what
  SPEC-SYS-003 keeps out.
- **A report says what was so.** It says whether a service answered when it was asked, never that it still answers.

### Named examples

Each example is one check, of a service at a valid address.

| What happens during the check                                                      | Accepted? |
| ---------------------------------------------------------------------------------- | --------- |
| The service accepts the request                                                    | Yes       |
| The service accepts the request on a retry, inside the time limit                  | Yes       |
| Nothing listens at the address                                                     | No        |
| The service cannot be verified as the one its address names                        | No        |
| A connection opens, and the service sends nothing until the time limit             | No        |
| The service refuses the credentials                                                | No        |
| The service asks for credentials, and none are set                                 | No        |
| Another kind of service listens there, and its reply makes no sense                | No        |
| The service replies that it is unavailable until the check ends                    | No        |
| The service replies that it rejects what the request holds                         | No        |
| The service accepts a request made with other credentials than the container's own | No        |

## Witnesses

A health check can pass, and one can fail on one service while another accepts.

```alloy
-- SPEC-START-019
run aHealthCheckPasses {
  some reply: ExternalService -> one Reply, given: set ExternalService | some given and healthCheckPasses[given, reply]
} for 2
-- SPEC-HEALTH-001, SPEC-HEALTH-002, SPEC-START-019
run oneServiceAcceptsAndAnotherDoesNot {
  some reply: ExternalService -> one Reply, given: set ExternalService |
    some notAccepting[given, reply] and some given - notAccepting[given, reply]
} for 2
```

## Limits

- **Scope:** the witnesses run for 2, which is enough for one service of each reply, and the checks for 3, which adds a
  service that is not given.
- **Rules, not models.** What counts as an answer, the time limit, that each service has it to itself, and the error a
  reply comes with are properties and named examples, reviewed and not tool-checked, for tests of the code to derive from. The
  model takes the reply a check ends with as given.
- **Not decided here:** how often a check retries within its limit, and whether services are asked one after another or
  at once.
