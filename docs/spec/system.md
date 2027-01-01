---
title: System claims
---

# System: what must hold of a request across tenant resolution, session admission and the callback?

Each feature file states one decision table and checks the claims about it. A claim that names the outcomes of more
than one feature belongs to no feature folder, as the `formal-specs` layout rule for the composition file sets, and the
hand-over between features is checked in neither: [outcomes.md](tenant_resolution/outcomes.md) knows no admission, and
[admission.md](session_admission/admission.md) checks only requests that resolution resolved, taking their resolved
tenant as given and guarding on `resolved` in a fact, not in a check. This file opens every feature's decision tables,
so the facts of each hold at once, and checks the two claims about that hand-over, from the
[claim map](README.md#system-claims). It also holds the claims about what every part of the system does, as rules:
[what telemetry and logs carry](#what-telemetry-and-logs-carry) and
[how service credentials are sent](#how-service-credentials-are-sent) and
[how the session store is reached](#how-the-session-store-is-reached).

## What the model holds

The model is the shared [tenancy](request/tenancy.md), [session](request/session.md) and [request](request/request.md) models,
with the outcome tables of [outcomes.md](tenant_resolution/outcomes.md) and [admission.md](session_admission/admission.md)
as facts over one set of requests: resolution sets each request's `outcome` and `configuration`, the shared request
model sets a resolved request's `resolvedTenant` to its selected alias, and admission then sets its `admissionOutcome`.
The response tables of [responses.md](session_admission/responses.md) and the callback's tables in
[callback.md](sign_in/callback.md) are opened too, so the witnesses show that the facts of every table are satisfiable
together. Each file is opened under an alias, so that a name two files declare, such as `tableOutcome`, can be read as
one file's.

```alloy
module system
open request/tenancy
open request/session
open request/request
open tenant_resolution/outcomes as resolution
open session_admission/admission as admission
open session_admission/responses as responses
open sign_in/callback as callback
```

## Claims

SPEC-SYS-001: admission
compares the session's tenant with the request's resolved tenant, and only on a request it takes as resolved; the shared
request model says a resolved request's tenant is its selected alias. The claim holds only while admission's guard and
that hand-over agree, and no feature file checks either: admission's checks range over resolved requests only, and the
request model's fact is assumed, not checked. The outcome table of resolution plays no part in this claim. A request
whose host names another alias than the static one is selected as the static alias, so the check ranges over static
mode.

```alloy
-- SPEC-SYS-001
assert admittedWasResolvedToItsSessionTenant {
  all r: Request | Admitted in r.admissionOutcome implies
    (Resolved in r.outcome and some r.session and r.session.tenant = selectedAlias[r])
}
-- SPEC-SYS-001
check admittedWasResolvedToItsSessionTenant for 2
```

SPEC-SYS-002: resolution refuses every request it
selects an alias for in an unusable directory, and admission admits only a resolved request, so the claim needs both
tables. No row of either states it.

```alloy
-- SPEC-SYS-002
assert unusableDirectoryAdmitsNoRequest {
  Deployment.directory = Unusable implies no r: Request | Admitted in r.admissionOutcome
}
-- SPEC-SYS-002
check unusableDirectoryAdmitsNoRequest for 2
```

## Scope

Scope 2 is the smallest that tells apart the cases the claims name: two tenant aliases, so that in static mode a
request's host can name an alias other than the static one, and a session can be of another tenant than its request's;
and two requests, sessions and tenant files. Every check is exhaustive within it, and the witnesses run at the same
scope.

## Witnesses

Admission and resolution are reachable together in each mode, and a request is refused by either, so the checks are not
true of tables that never admit or never refuse.

```alloy
-- SPEC-SYS-001
run admittedInHostMode {
  Deployment.mode = HostMode
  some r: Request | Admitted in r.admissionOutcome
} for 2

-- SPEC-SYS-001
run admittedInStaticModeUnderOtherHost {
  Deployment.mode = StaticMode
  some r: Request | some r.hostAlias and r.hostAlias != Deployment.staticAlias and Admitted in r.admissionOutcome
} for 2

-- SPEC-SYS-001
run resolvedButRefusedByAdmission {
  some r: Request | Resolved in r.outcome and Forbidden in r.admissionOutcome
} for 2

-- SPEC-SYS-002
run unusableDirectoryNotAdmitted {
  Deployment.directory = Unusable
  some r: Request | ConfigurationFailure in r.outcome and Admitted not in r.admissionOutcome
} for 2
```

## What telemetry and logs carry

### Properties

SPEC-SYS-003 follows from these properties:

- The rule covers all telemetry and application log output, the process output and the browser's console included, in
  every environment. It covers what a request, a sign-in, a start or background work writes or exports, whether it
  succeeds or fails.
- It holds whatever produced the output. What a framework or library records is held to it as much as what the system
  writes itself, so a value is taken out, or never recorded, wherever it comes from.
- What is excluded, and what is allowed, is what PREETS-SECURITY-003 says. Its exceptions for a file path, or for a
  name or identifier that says where the server runs, hold whether the system makes that one itself or is given it from
  outside. What the system adds to one itself always keeps to that. One it is given from outside, whole or as a part of one
  it makes, is written as it is, and nothing looks for an excluded value in it: whoever chose it keeps to that. The host
  name of a service the server calls, a request host that is a name, and a tenant's name or alias are written as they are
  too, whole or as a part of a name, identifier or file path the system makes. An excluded value inside any other name or
  identifier from outside never appears. No setting and no log level changes it.
- A failed start's telemetry may carry the value of any setting but a credential setting as the operator wrote it, in an
  attribute of a span or of an event recorded on one, and nothing looks for an excluded value in it: the operator keeps
  secrets out of such a setting. Its log records, its metrics and the process output get no such allowance.

### Named examples

| What happens                                                                                   | What it may carry                                                                             | What it never carries                                                                                             |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| A request whose query string holds a person's name succeeds                                    | That it succeeded, and the server's host name                                                 | The query string, the name in it, the client's IP address and port                                                |
| A request in a session fails                                                                   | The application's own random identifier for its user, or for the person the request was about | The session identifier, the user's name and email address                                                         |
| A tenant file is malformed, in a directory an operator named after a person                    | The file's path, with the directory as the operator set it and the tenant's alias             | The contents of the file, or any other person's name that the system adds to the path, except the process owner's |
| A framework traces a request that carries a cookie                                             | That the request was served                                                                   | The cookie's value                                                                                                |
| A sign-in fails, and the identity provider's error repeats a token                             | That the sign-in failed, and for which tenant                                                 | The token, the authorization code, the person's subject                                                           |
| A start fails because nothing answers at its session store address, `rediss://192.0.2.10:6379` | That address as written, in an attribute of a span or of an event on it                       | The IP address or port in the process output, a log record or a metric; the session store password anywhere       |
| A running container's session store refuses its password                                       | The session store's name, and the error's stack trace with its file paths                     | The password, and any encoding or digest of it                                                                    |
| A script fails in the browser                                                                  | The error and its stack trace                                                                 | An access token, the browser's user agent                                                                         |
| The system builds its service-instance identifier from its container's IP address              | The identifier, with that IP address readable in it                                           | A port, a hash of that address, or the IP address of a machine the server does not run on                         |
| A client sends a request identifier with an IP address in it                                   | That the request was served                                                                   | The IP address in the identifier                                                                                  |
| A library adds details of its process to every signal it exports                               | A container or task identifier                                                                | The process ID, the process owner, the command line                                                               |

### Limits

- **Rules, not models.** SPEC-SYS-003 is about the text of what is written or exported, and no model holds text, so it is
  reviewed against its properties and examples and not tool-checked, for tests of the code to derive from.
- **Not covered:** the audit, access and activity records that PREETS-SECURITY-003 makes an exception for, beyond that
  exception; and other protected health information and free text in the same output (PREETS-HIPAA-003).

## How service credentials are sent

### Properties

SPEC-SYS-007 follows from the first, second, fifth and sixth properties, SPEC-SYS-010 from the third, SPEC-SYS-011 from
the fourth, and SPEC-SYS-008 from the last:

- The rule covers every service credential, whichever part of the system sends it: the session store password, the
  collector headers, an identity provider client secret, and a value issued for one person's sign-in, such as an
  authorization code or an access token.
- A service that cannot be verified gets no service credential, unless its address asks for an unprotected connection
  and the connection is a same-machine connection or a local development connection.
- An address that asks for a protected connection gets a protected one to the verified service, or no credential, on the
  same machine and in local development too, so a developer who tests a protected connection sees what a deployed
  environment would do. The [session store's connection](#how-the-session-store-is-reached) follows the same rule.
- A failed protected connection never leads to an unprotected one, on the same machine included. Falling back would give
  the credential away exactly when someone interferes with the protected connection, and in local development would hide
  that it is broken.
- For a service whose address asks for an unprotected connection, in a deployed environment, where the service runs and
  the path the traffic takes decide which connections are allowed, and a private network alone is not enough.
- In a local development environment, a service whose address asks for an unprotected connection gets the credential
  wherever it runs. A development credential may be published with the code, and a developer whose work is not about
  protecting connections should not have to set one up.
- A learned address is trusted only as far as the way it came. The connection to the address must still be one
  SPEC-SYS-007 allows.

### Named examples

SPEC-SYS-007, SPEC-SYS-010 and SPEC-SYS-011: each example is one connection that a service credential would be sent over, in a deployed
environment unless it says otherwise.

| Connection                                                                                                          | Sent? | Why                                                                                |
| ------------------------------------------------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------- |
| To a session store on another machine, encrypted, with the store verified first                                     | Yes   | It is protected in transit                                                         |
| To a collector beside the container on one machine, not encrypted                                                   | Yes   | It is a same-machine connection                                                    |
| To a session store on another machine in a private network, not encrypted                                           | No    | A private network alone does not protect it                                        |
| To a session store on another virtual machine of the same physical host, not encrypted                              | No    | Each deployed virtual machine is a machine of its own                              |
| To a session store on another machine, encrypted, with a certificate for another name                               | No    | The store is not verified                                                          |
| To a session store whose protected connection fails, while it also accepts an unprotected one                       | No    | The credential never falls back                                                    |
| To an identity provider on another machine, not encrypted, with a person's authorization code                       | No    | A value issued for one sign-in is a service credential                             |
| To a collector beside the container on one machine, over TLS, with a certificate that cannot be verified            | No    | The address asks for a protected connection, so being on one machine is not enough |
| To a collector's `http://localhost` address, after the connection to its `https://localhost` address failed         | No    | The credential never falls back, though it would stay on one machine               |
| In local development, to a session store on another machine, not encrypted                                          | Yes   | It is a local development connection                                               |
| In local development, to an identity provider on the developer's own computer, not encrypted                        | Yes   | It is a same-machine connection                                                    |
| In local development, to an `http://` token address that a provider reached over `https://` gave                    | Yes   | Each address decides for its own connection                                        |
| In local development, to a session store over TLS, with a certificate for another name                              | No    | The address asks for a protected connection, and the store is not verified         |
| In local development, to a session store whose protected connection fails, while it also accepts an unprotected one | No    | The credential never falls back                                                    |

SPEC-SYS-008: in each example an identity provider's published description of itself gives the address of its token
service, and the connection to that address is protected in transit.

| How the description came                                                                             | Client secret sent there? | Why                                         |
| ---------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------- |
| From the verified provider, over a connection on whose protected path nobody could alter the address | Yes                       | The address is the provider's own           |
| In a deployed environment, over an unencrypted connection from another machine                       | No                        | Someone on the path could have altered it   |
| From another machine whose address asks for a protected connection, but that was not verified        | No                        | An impostor could have given the address    |
| Over a same-machine connection                                                                       | Yes                       | Nobody else was on the path                 |
| In local development, over an unencrypted connection from another machine                            | Yes                       | It came over a local development connection |

### Limits

- **Rules, not models.** SPEC-SYS-007, SPEC-SYS-008, SPEC-SYS-010 and SPEC-SYS-011 are reviewed against their properties and examples and not
  tool-checked, for tests of the code to derive from.
- **Not covered:** what the system does instead when it does not send a credential. A start with one its address cannot
  carry is refused (SPEC-CONFIG-027 and SPEC-CONFIG-028).
- **Not covered:** what a development credential gives access to (PREETS-SECURITY-004 AC5). No container can tell which
  other environments accept a credential, so an assessment of the credentials shows it.

## How the session store is reached

### Properties

SPEC-SYS-009 follows from these properties:

- The rule holds with a password and without one, because what the store holds needs protecting either way: who is signed
  in, and the one-time values of a sign-in in progress.
- It covers every connection to the store, those of a start's check and of every request alike. When the session store address asks for
  a protected connection, only a protected one to the verified store is used, on the same machine and in local development
  too. An address the store gives that asks for one gets only a protected one as well.
- For a store whose address asks for an unprotected connection, in a deployed environment, where the store runs decides
  whether a plain connection is allowed. In a local development
  environment, a store whose address asks for a plain connection is reached over one wherever it runs.

### Named examples

Each example is a session store that asks for no password, in a deployed environment unless it says otherwise.

| Session store                                                                                                | Reached? | Why                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------- | --------------------------------------------------------- |
| On the developer's own computer, not encrypted                                                               | Yes      | It is a same-machine connection                           |
| Beside the container in one pod or task, not encrypted                                                       | Yes      | It is a same-machine connection                           |
| On another machine, encrypted, with the store verified first                                                 | Yes      | Nobody on the path can read or alter it                   |
| Run by another organization, encrypted and verified up to its entry point, not behind it                     | Yes      | The protected path ends at the entry point                |
| On another machine, reached through a proxy that passes the traffic on unencrypted                           | No       | The protected path runs to the store                      |
| On another machine in a private network, not encrypted                                                       | No       | Someone on the network can read or alter it               |
| On another machine, encrypted, with a certificate for another name                                           | No       | The store is not verified                                 |
| On the developer's own computer, at a plain address, after the connection to its `rediss://` address failed  | No       | The session store address asks for a protected connection |
| On the developer's own computer, encrypted, with a certificate that cannot be verified                       | No       | The address asks for a protected connection               |
| In local development, on another machine, not encrypted                                                      | Yes      | It is a local development connection                      |
| In local development, on another machine, whose protected connection fails while it also accepts a plain one | No       | No unprotected connection is used instead                 |

### Limits

- **Rules, not models.** SPEC-SYS-009 is reviewed against its properties and examples and not tool-checked, for tests of
  the code to derive from. The startup phase refuses an address that could not keep it (SPEC-CONFIG-027).
- **Not covered:** that the session store of a local development environment holds data of synthetic users only
  (PREETS-SECURITY-005 AC3). No container can tell a synthetic user from a real person, so an assessment shows it.
