---
id: PREETS-SECURITY-003
classifications:
  - Security
---

# Keep secrets, session and sign-in values, personal information and network addresses out of telemetry and logs

## Owner / responsible boundary

Every part of the system, in the server or the browser, that emits telemetry or application log output

## Description

An auditor, or anyone who can read what the system emits, finds none of the following values in it:

- secrets, such as passwords, keys and tokens, and the values of Authorization and Cookie headers. A user name is not a
  secret, as the glossary defines one. A user name that identifies a person is still personal information;
- session identifiers and other cookie values. A session identifier is the value a browser presents to name its session,
  as the glossary defines it, which lets a reader act as the session. An opaque per-session identifier generated only
  for telemetry, which cannot be used to act as the session, is not a session identifier;
- access, ID and refresh tokens;
- sign-in values: authorization codes and a sign-in transaction's one-time values, such as state, nonce and PKCE
  verifiers;
- the query string of any request the system receives or makes;
- network addresses, and these details of any machine or process that runs the system, server or browser: operating
  system, process owner, process ID and command line; and the browser's user agent and platform. A
  network address is an IP address or port, including the client's, the server's own and those of the services the
  server calls, such as the session store and the identity provider. An IP address is a network address even when it is
  the request host. The host names of the services the server calls are not excluded, and neither is a request host that
  is a name, with its port. These are the only machine and process details this requirement excludes;
- personal information: anything that identifies a person, whether or not they signed in. It includes the subject, name,
  email address and any other identifier or detail that an identity provider gives about them, and other details such as
  a phone number or postal address;
- any encoding or digest of a value above, and any part of one from which the value, or the person, session or client
  machine it belongs to, can be traced.

Telemetry and log output may carry a name or identifier that says where the server runs: a host name or identifier; a node, container, pod or
task name or identifier; a namespace or deployment name; a cloud account, region, availability zone or cloud-resource
identifier; and a service-instance identifier. They may carry a file path too, such as
one in a stack trace.

A name, identifier or file path of these kinds, whether the system makes it itself or is given it from outside, must not
contain any other value listed above unless any of the following is true:

- it says where the server runs, and the value is the IP address, in a readable form, of the machine the server runs on
  or of the container, pod or task it runs in;
- it is a file path, and the value is the name of the process owner.

A form of an IP address must be considered a readable form if a reader can see the address in it, as in `10.0.1.23` or
`ip-10-0-1-23`. A digest of an address, or an encoding that hides it, is not a readable form.

The system must keep this rule for what it adds itself to a name, identifier or file path of these kinds. Whoever chooses
one that the system is given from outside, whole or as a part of one it makes, such as the operator who sets a setting or
names the machine the system runs on, must keep the rule for that one. Whoever names a tenant must keep listed values out
of its name and alias.

The system need not look for a listed value in any of the following:

- a file path, or a name or identifier that says where the server runs, if the system is given it from outside;
- the host name of a service the server calls;
- a request host that is a name;
- the name or alias of a tenant;
- any of these that the system uses as a part of a name, identifier or file path that it makes itself.

Telemetry and log output may carry each of these as it is. A listed value inside any other name or identifier from
outside, such as a request identifier that a client sends, is still excluded.

A failed start's telemetry may carry, in span text, the value of a setting as the operator wrote it, such as the
session store address with its host and port, unless the setting is a credential setting. This holds whatever made the
start fail, and whether or not the value is valid. The value of a credential setting, such as the session store password
or the collector headers, is still excluded. The system need not look for a listed value in a value it carries this way.
An operator must keep secrets out of the value of every setting that is not a credential setting. The value of a setting
gets no such allowance anywhere else, such as in a log record, a metric or application log output.

A text in a trace must be considered span text if it is any of the following:

- the name of a span;
- the status message of a span;
- an attribute of a span;
- the name of an event recorded on a span;
- an attribute of an event recorded on a span.

An event recorded on a span counts whatever it records, such as an error or a repeated log record. Any other text,
such as that of a log record in exported logs or application log output, of a metric or of the source of the telemetry,
is not span text.

A setting's value may stand inside longer span text, such as an error's message.

Telemetry and log output may point to a person, whether or not they are a user, only by an identifier that
meets all of the following:

- the application made it for that person;
- it is random, and not derived from any information about the person;
- on its own it does not identify the person, who can be found only by looking it up in the application's own storage.

This limit does not apply to a value if any of the following is true:

- one of the two exceptions above allows it;
- it is inside a name, identifier or file path in which the system need not look for a listed value;
- it is in the value of a setting, where a failed start's telemetry may carry that value.

What the system emits is all of the following:

- traces, metrics and logs exported from the server;
- traces, metrics and logs exported from the browser;
- application log output, such as the console, whatever its destination.

The rule holds in every environment the system runs in, including local development and the local verification mode. It
holds whatever produced the signal, including framework and library instrumentation. The values listed here are excluded
even where they are also PHI. Other PHI and free text in these outputs are governed by
[PREETS-HIPAA-003](PREETS-HIPAA-003.md). The audit, access and activity records that
[PREETS-HIPAA-002](PREETS-HIPAA-002.md), [PREETS-HIPAA-004](PREETS-HIPAA-004.md) and
[PREETS-HIPAA-008](PREETS-HIPAA-008.md) require may carry the personal information that identifies their actor and their target and the
client's network address; every other listed value stays excluded from
them. The test runner's own output in an automated test run, such as assertion messages and test code output, is not
what the system emits. The output and exported telemetry of the system's processes and pipelines that a test run starts
stay covered, as does the local verification mode.

## Rationale

Telemetry and log output leave the application's access controls: they reach observability backends, consoles and the
people and tools that read them. A secret, session identifier or sign-in value found there lets its reader act as a
person or session. Personal information, or an encoding, digest or traceable part of a listed value, links records to a
person or a session. A query string can carry any of these values. A client's network address and its browser's details
can point to a person. A command line can hold a secret. The server's other process details and its network addresses
help a reader target the system, and an operator does not need them on their own to find where it runs. The names and
identifiers that do say where the server runs are allowed, because an operator needs them to trace a problem to the copy
of the system that had it. Platforms commonly build a host or node name from an address, and a home directory from its
owner's name. Banning the two values there would take away names and paths the operator needs to trace a problem.
Looking for a listed value inside every such name would need the system to know every person's name and every address,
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

1. Exported traces, metrics and logs from the server and from the browser contain none of the values the Description
   lists, other than any of the following:
   - what the Description allows, including the two exceptions it makes for a name, identifier or file path, whether the
     system made it itself or was given it from outside;
   - any other value inside a name, identifier or file path in which the Description says the system need not look for
     one;
   - in the span text of a failed start's telemetry, the value, as the operator wrote it, of a setting that is not
     a credential setting.
2. Application log output, such as the console, contains none of the values the Description lists, whatever its
   destination, other than the values that the first two items of criterion 1's list allow.
3. Criteria 1 and 2 hold in every environment the system runs in, including local development and the local verification
   mode.
4. Criteria 1 and 2 hold whatever produced the signal, including framework and library instrumentation.
5. Where telemetry or application log output points to a person, outside the audit, access and activity records that
   PREETS-HIPAA-002, PREETS-HIPAA-004 and PREETS-HIPAA-008 require, and other than by a value inside a name, identifier
   or file path, or in the value of a setting, that criterion 1's list allows, it does so only by an identifier
   that meets every condition the Description lists.

## Verification Plan

Runtime telemetry and log assessment in the local verification mode, with synthetic users, in a run in which the browser
exports telemetry. Evidence covers sign-in, a request to a protected resource, a request with a query string, a request
whose client sends an identifier that holds a synthetic listed value, logout, session expiry, and two failed starts with
the session store password and the collector headers set: one with an invalid session store address, and one whose
session store does not answer at a valid address. It reads the exported server and browser traces, metrics and logs and
the captured application log output of the server and the browser. It shows that none of the following appears in them:
the run's own secrets, cookie values and session identifiers, sign-in values, query strings and personal information,
that of a synthetic person who never signs in included; any encoding or digest of any of them, or part from which one
can be traced; the listed value in the client's identifier; and the network addresses, process details, user agent and
platform of the machines that ran it, apart from the exceptions the Description makes. It also shows that each
identifier that points to a person is one the application made, at random, apart from the same exceptions. For each
failed start, it shows that the address as written appears nowhere but in span text, and that the values of the
two credential settings appear nowhere. The assessment is one-off, with its result recorded in the pull request of each
delivery that changes instrumentation, logging, or a dependency or framework that emits telemetry or log output; it is
not a durable test. Limits: each result holds only for the revision assessed, so a dependency or framework upgrade that
changes instrumentation is not covered until it is assessed; it covers only the staged flows, so failure paths such as a
denied or unavailable sign-in callback are not covered; browser evidence covers only what the browser exports when it
exports telemetry; it finds a digest only for the digest algorithms and encodings it searches; it shows the output of a
local process, not a deployed environment's telemetry pipeline or log destinations; and it covers local development only
where local development shares the local verification mode's instrumentation.

## Open questions

- "Local verification mode", "local development", "application log output" and "audit, access and
  activity records" have no glossary entry yet.
- Whether the values kept out of the audit, access and activity records are kept out of a record that is not telemetry or
  log output, such as one held only in the application's own storage. To be settled when the audit log is designed.

## Design constraints

- A failed start's telemetry carries the value of a setting only in span text. A maintainer explicitly
  approved this choice.
