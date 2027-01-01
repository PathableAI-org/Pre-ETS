---
id: PREETS-SECURITY-003
classifications:
  - Security
---

# Keep secrets, session and sign-in values, personal information and network addresses out of telemetry and logs

## Owner / responsible boundary

Every part of the system, in the server or the browser, that emits telemetry or application log output

## Description

An auditor, or anyone else who can read what the system emits, finds no secret, session or sign-in value, personal
information or network address in it. The exceptions let telemetry and logs say where the system runs, and let the
telemetry of a failed start show what was written in its settings.

## Definitions

- **What the system emits:** the traces, metrics and logs exported from the server and from the browser, and application
  log output, such as the console, whatever its destination. It includes what the processes and pipelines that a test run
  starts emit, but not the test runner's own output, such as assertion messages and test code output.
- **Excluded value:** any of the following, even where it is also PHI. Other PHI and free text are governed by
  [PREETS-HIPAA-003](PREETS-HIPAA-003.md).
  - A secret, such as a password, key or token, and the value of an Authorization or Cookie header. A user name is not a
    secret, but one that identifies a person is personal information.
  - A session identifier or other cookie value. An opaque per-session identifier generated only for telemetry, which
    cannot be used to act as the session, is not a session identifier.
  - An access, ID or refresh token.
  - A sign-in value: an authorization code, or one of a sign-in transaction's one-time values, such as state, nonce and
    PKCE verifiers.
  - The query string of any request the system receives or makes.
  - A network address: an IP address or port, including the client's, the server's own and those of the services the
    server calls. An IP address is one even when it is the request host. The host name of a service the server calls is
    not one, and neither is a request host that is a name, with its port.
  - The operating system, process owner, process ID or command line of any machine or process that runs the system, server
    or browser, and the browser's user agent and platform. No other machine or process detail is excluded.
  - Personal information: anything that identifies a person, whether or not they signed in, such as the subject, name,
    email address or other detail an identity provider gives about them, a phone number or a postal address.
  - Any encoding or digest of a value above, and any part of one from which the value, or the person, session or client
    machine it belongs to, can be traced.
- **Location name:** a file path, or a name or identifier that says where the server runs: a host name or identifier; a
  node, container, pod or task name or identifier; a namespace or deployment name; a cloud account, region, availability
  zone or cloud-resource identifier; or a service-instance identifier.

## Assumptions

- Operators put secrets only in credential settings. So the system does not look for one in the value of any other
  setting that a failed start shows (criterion 8).
- Whoever chooses a location name that the system is given from outside, such as the operator who sets a setting or names
  a machine, keeps out of it every excluded value that criterion 6 does not allow. Whoever names a tenant keeps excluded
  values out of its name and alias. So the system does not look for them there (criterion 7).

## Rationale

Telemetry and log output leave the application's access controls: they reach observability backends, consoles and the
people and tools that read them. A secret, session identifier or sign-in value found there lets its reader act as a
person or session. Personal information, or an encoding, digest or traceable part of an excluded value, links records to a
person or a session. A query string can carry any of these values. A client's network address and its browser's details
can point to a person. A command line can hold a secret. The server's other process details and its network addresses
help a reader target the system, and an operator does not need them on their own to find where it runs. The names and
identifiers that do say where the server runs are allowed, because an operator needs them to trace a problem to the copy
of the system that had it. Platforms commonly build a host or node name from an address, and a home directory from its
owner's name. Banning the two values there would take away names and paths the operator needs to trace a problem.
Looking for an excluded value inside every such name would need the system to know every person's name and every address,
so the person who names a place where the server runs, a file path or a tenant keeps them out. The host names of called
services, request hosts and tenant names appear as they are because an operator needs to tell which service, host or
tenant a problem concerned. An operator whose start failed needs to see what was written in a setting to find a mistake
in it, such as a malformed address or a wrong port. The operator who writes a setting knows what is in it, so the
operator keeps secrets out, and a secret has a credential setting to go in, whose value is never shown. An operator also
needs to trace a failed request to its session and to the person it was about. An identifier that is only a key into the
application's own storage lets them do that, while someone who has the output alone learns nothing about who the person
is. It is still information about a person, so it does not make the output safe to publish. A violation discloses one of
these values to everyone who can read the output, and an auditor finds it there. The rule holds in every environment and
for every producer of a signal. Output from local development and the local verification mode is read by developers and
agents and copied into issues, pull requests and other shared records. A value emitted there, or by instrumentation the
team did not write, reaches those records as surely as it reaches a deployed environment's telemetry.

## Acceptance criteria

1. Exported traces, metrics and logs from the server and from the browser contain no excluded value, other than one that
   criteria 6 to 9 allow.
2. Application log output, such as the console, contains no excluded value, whatever its destination, other than one that
   criteria 6, 7 and 9 allow.
3. Criteria 1 and 2 hold in every environment the system runs in, including local development and the local verification
   mode.
4. Criteria 1 and 2 hold whatever produced the signal, including framework and library instrumentation.
5. Telemetry and application log output point to a person, whether or not they are a user, only by a value that criteria 6
   to 9 allow there, or by an identifier that meets all of the following:
   - the application made it for that person;
   - it is random, and not derived from any information about the person;
   - on its own it does not identify the person, who can be found only by looking it up in the application's own storage.
6. What the system puts in a location name itself, whether it makes the whole name or adds to one, contains no excluded
   value other than the following:
   - in a name or identifier that says where the server runs, the IP address, in a readable form, of the machine the
     server runs on or of the container, pod or task it runs in;
   - in a file path, the name of the process owner.
7. Each of the following may appear as it is, whole or as a part of a location name that the system makes, whatever it
   contains:
   - a location name that the system is given from outside;
   - the host name of a service the server calls;
   - a request host that is a name;
   - the name or alias of a tenant.

   An excluded value inside any other name or identifier from outside, such as a request identifier that a client sends,
   does not appear.
8. The span text of a failed start's telemetry may carry the value of a setting as the operator wrote it, alone or inside
   longer text such as an error's message, whatever made the start fail and whether or not the value is valid. The value
   of a credential setting, such as the session store password or the collector headers, is an excluded value there too.
   The value of any other setting gets no such allowance outside that span text, such as in a log record, a
   metric or application log output.
9. The audit, access and activity records that [PREETS-HIPAA-002](PREETS-HIPAA-002.md),
   [PREETS-HIPAA-004](PREETS-HIPAA-004.md) and [PREETS-HIPAA-008](PREETS-HIPAA-008.md) require may carry the personal
   information that identifies their actor and their target, and the client's network address. They contain no other
   excluded value.

## Open questions

- "Local verification mode", "local development", "application log output" and "audit, access and
  activity records" have no glossary entry yet.
- Whether the values kept out of the audit, access and activity records are kept out of a record that is not telemetry or
  log output, such as one held only in the application's own storage. To be settled when the audit log is designed.

## Design constraints

- A failed start's telemetry carries the value of a setting only in span text. A maintainer explicitly
  approved this choice.
