---
title: Health check pipeline
---

# Health check pipeline: which external services answer

A health check asks each **external service** it is given whether it answers, and reports every failure those checks end
with. This shared model is what every health check has in common, whoever runs it and whichever services it is given. It
names no service and no stage that runs it.

It takes as given a set of external services, the settings and credentials to reach each with, a health check time limit,
and the failures each service's check ends with. It gives a report: every failure, with the service it is of.

## The pipeline

Each service given goes through the first two stages on its own. The third gathers what every one of them gave.

| Stage                     | Needs                             | Gives                | Fails with | Note                                                                      |
| ------------------------- | --------------------------------- | -------------------- | ---------- | ------------------------------------------------------------------------- |
| Make the harmless request | A service to check                | What the service did | never      | Ends at the time limit at the latest; no answer by then is an outcome too |
| Judge what came back      | What the service did              | The service's result | never      | The service's own definition gives its failures, or none if it accepted   |
| Gather the results        | The result of every service given | The report           | never      | SPEC-HEALTH-001                                                           |

No stage fails: a service that does not answer is a result, not a failure of the health check. So a health check always
ends with a report, and only whoever runs it says what the report means.

## What an external service defines

A health check knows how to ask any external service because each one defines the same three things, in its own file:

- **Its harmless request:** one suited to the service, which changes nothing anyone relies on
  ([harmless request](../../../GLOSSARY.md)).
- **What it accepts:** which answer to that request shows that the service does what Pre-ETS needs of it.
- **Its error conditions:** the ways its request can end without being accepted, each of which gives a failure. They
  belong to the service. The pipeline reports the failures and tells none apart, so a service can have any, and change
  them, without a change here.

## What the model holds

The check of one service ends with the **failures** the service's definition gives, and the service **accepted** its
request exactly when there are none. The model leaves free which failures every service's check would end with, and the
**report** says what a health check makes of them. A health check **passes** when its report holds no failure. A health
check given no service passes.

```alloy
module health_check/pipeline

abstract sig ExternalService {}

sig Failure {}

fun report[given: set ExternalService, failures: ExternalService -> Failure]: ExternalService -> Failure {
  given <: failures
}

fun notAccepting[given: set ExternalService, failures: ExternalService -> Failure]: set ExternalService {
  report[given, failures].Failure
}

pred healthCheckPasses[given: set ExternalService, failures: ExternalService -> Failure] {
  no report[given, failures]
}
```

## Claims

SPEC-HEALTH-001: whoever runs a health check decides what it means from the report alone, so a failure left out would
read as a service that accepted, and one that no check ended with would send someone to mend a service that works. A
report that held only the first failure, or a failure of a service that was not given, fails this check. Operators would
notice how many failures are reported wherever a report is shown to them. It is kept free to change, not promised to
them, because PREETS-OPS-010 lets a failed start tell only one.

```alloy
-- SPEC-HEALTH-001
check everyFailureIsReportedAndNoOther {
  all failures: ExternalService -> Failure, given: set ExternalService {
    all v: given | failures[v] in report[given, failures][v]
    all v: ExternalService, f: report[given, failures][v] | v in given and f in failures[v]
  }
} for 3
```

SPEC-HEALTH-002: a service that is down must not hide how another's check ended, or whoever reads the report would mend
one service only to find the next. The check gives one health check two worlds in which the check of one service ends the
same and the others need not. A health check that stopped at the first service that did not accept fails it. It is kept
free to change for the reason SPEC-HEALTH-001 is.

```alloy
-- SPEC-HEALTH-002
check noServiceChangesTheReportOfAnother {
  all f1, f2: ExternalService -> Failure, given: set ExternalService, v: given |
    f1[v] = f2[v] implies report[given, f1][v] = report[given, f2][v]
} for 3
```

## Rules

### Properties

SPEC-START-016, SPEC-START-019, SPEC-START-036, SPEC-HEALTH-001 and SPEC-SYS-003 use these properties:

- **What counts as an answer.** A service has answered only when it accepts its harmless request, made with the
  container's own settings and credentials. An open connection is not enough: a connection can open to the wrong service,
  or to one that refuses every request that follows. A harmless request changes nothing anyone relies on, so a check can
  run while any container serves.
- **Any other end is not accepted.** A check that ends in any way but the service accepting the request within the time
  limit ends with a failure, whether or not the service's own error conditions name that way. An unexpected error during
  a check is a failure of that service.
- **Time limit.** The check of each service ends within the health check time limit, every retry included.
- **Each service on its own.** Each service has the whole time limit to itself, so a slow one takes no time from another
  (SPEC-HEALTH-002).
- **A failure carries its error.** Each failure in the report says which service it is of and holds the error the check
  met (SPEC-HEALTH-001). An error can repeat what the service sent, what the request held or where the service is, so whoever writes it out takes out what
  SPEC-SYS-003 keeps out.
- **A report says what was so.** It says whether a service answered when it was asked, never that it still answers.

### Named examples

SPEC-START-019: each example is one check, of a service at a valid address. Whoever sets the time limit gives the examples
of it.

| What happens during the check                                                      | Accepted? |
| ---------------------------------------------------------------------------------- | --------- |
| The service accepts the request                                                    | Yes       |
| Nothing listens at the address                                                     | No        |
| The service cannot be verified as the one its address names                        | No        |
| The service refuses the credentials                                                | No        |
| The service asks for credentials, and none are set                                 | No        |
| Another kind of service listens there, and its reply makes no sense                | No        |
| The service replies that it is unavailable until the check ends                    | No        |
| The service replies that it rejects what the request holds                         | No        |
| The service accepts a request made with other credentials than the container's own | No        |

SPEC-HEALTH-001 and SPEC-HEALTH-002: each example is one health check given two services, whether it asks them one after
another or at once.

| How the first service's check ends    | How the second's ends          | The report holds                      |
| ------------------------------------- | ------------------------------ | ------------------------------------- |
| It accepts                            | It accepts                     | Nothing, and the health check passes  |
| Nothing listens at its address        | It accepts                     | The first's failure alone             |
| Nothing listens at its address        | Nothing listens at its address | A failure of each, with its own error |
| It sends nothing until the time limit | It refuses the credentials     | A failure of each, with its own error |

## Witnesses

A health check can pass, one can fail on one service while another accepts, and one can report the failures of two
services at once.

```alloy
-- SPEC-START-019
run aHealthCheckPasses {
  some failures: ExternalService -> Failure, given: set ExternalService |
    some given and healthCheckPasses[given, failures]
} for 2
-- SPEC-HEALTH-001, SPEC-HEALTH-002, SPEC-START-019
run oneServiceAcceptsAndAnotherDoesNot {
  some failures: ExternalService -> Failure, given: set ExternalService |
    some notAccepting[given, failures] and some given - notAccepting[given, failures]
} for 2
-- SPEC-HEALTH-001, SPEC-HEALTH-002
run twoServicesFailAtOnce {
  some failures: ExternalService -> Failure, given: set ExternalService | #notAccepting[given, failures] = 2
} for 2
```

## Limits

- **Scope:** the witnesses run for 2, which is enough for one service that accepts and one that does not, and the
  checks for 3, which adds a service that is not given. More than one failure lets a report hold some and drop others.
- **Rules, not models.** What counts as an answer, the time limit, that each service has it to itself, and the error a
  failure holds are properties and named examples, reviewed and not tool-checked, for tests of the code to derive from. The
  model takes the failures a check ends with as given.
- **Not decided here:** how often a check retries within its limit, and whether services are asked one after another or
  at once. Either way every service given is asked, because its failures are reported (SPEC-HEALTH-001).
