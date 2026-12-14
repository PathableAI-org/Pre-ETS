---
id: PREETS-SECURITY-003
classifications:
  - Security
---

# Keep credentials, session and sign-in values, and host identifiers out of telemetry and logs

## Owner / responsible boundary

Every part of the system, in the server or the browser, that emits telemetry or application log output

## Description

An auditor, or anyone who can read what the system emits, finds none of the following values in it:

- credentials, API keys, and the values of Authorization and Cookie headers;
- session identifiers and other cookie values. A session identifier is the value a browser presents to name its session,
  as the glossary defines it, which lets a reader act as the session. An opaque per-session identifier generated only
  for telemetry, which cannot be used to act as the session, is not a session identifier;
- access, ID and refresh tokens;
- sign-in values: authorization codes and a sign-in transaction's one-time values, such as state, nonce and PKCE
  verifiers;
- the query string of any request the system receives or makes;
- host and process attributes of any machine or process that runs the system, server or browser: host name and
  identifier, including container, pod and cloud-resource identifiers and a service-instance identifier that names a
  machine or process; network addresses; operating system, process owner, process ID, command line and executable path;
  and the browser's user agent and platform. A network address is an IP address or port, including the client's, the
  server's own and those of the services the server calls, such as the session store and the identity provider. An IP
  address is a network address even when it is the request host. The host names of the services the server calls are not
  host attributes, and neither is a request host that is a name, with its port. An opaque identifier generated only for
  telemetry, which names no machine or process, is not a host identifier. These are the only host and process attributes
  this requirement excludes;
- the identity claims of any person, whether or not their sign-in succeeded, including subject, name and email address;
- any part, encoding or digest of a value above.

What the system emits is all of the following:

- traces, metrics and logs exported from the server;
- traces, metrics and logs exported from the browser;
- application log output, such as the console, whatever its destination.

The rule holds in every environment the system runs in, including local development and the local verification mode. It
holds whatever produced the signal, including framework and library instrumentation. The values listed here are excluded
even where they are also PHI. Other PHI and free text in these outputs are governed by PREETS-HIPAA-003. The audit,
access and activity records that PREETS-HIPAA-002, PREETS-HIPAA-004 and PREETS-HIPAA-008 require may carry the identity
claims of their actor and their target and the client's network address; every other listed value stays excluded from
them. The test runner's own output in an automated test run, such as assertion messages and test code output, is not
what the system emits. The output and exported telemetry of the system's processes and pipelines that a test run starts
stay covered, as does the local verification mode.

## Rationale

Telemetry and log output leave the application's access controls: they reach observability backends, consoles and the
people and tools that read them. A credential, token, session identifier or sign-in value found there lets its reader
act as a person or session. An identity claim, or any part, encoding or digest of a listed value, links records to a
person or a session. A query string can carry any of these values. Host and process attributes identify and fingerprint
the machines and processes the system runs on, which tells a reader where and on what the system runs and helps them
target it. A violation discloses one of these values to everyone who can read the output, and an auditor finds it there.
The rule holds in every environment and for every producer of a signal. Output from local development and the local
verification mode is read by developers and agents and copied into issues, pull requests and other shared records. A
value emitted there, or by instrumentation the team did not write, reaches those records as surely as it reaches a
deployed environment's telemetry.

## Sources

- Decision: Maintainer decisions on 2026-12-13, made while grilling the parent spec
  [#742](https://github.com/PathableAI-org/Pre-ETS/issues/742). They set the values, the outputs, every environment
  including local development and the local verification mode, every producer of a signal including framework and
  library instrumentation, the Security classification, and that this requirement extends PREETS-HIPAA-003 and
  PREETS-OPS-008 and restates neither.
- Decision: Maintainer decisions on 2026-12-14, made while drafting this requirement and in answer to five rounds of its
  requirements review, settle this Verification Plan and the following, which replace any narrower reading of the
  2026-12-13 decisions. The listed values are excluded even where they are also PHI. Identity claims are those of any
  person, whether or not their sign-in succeeded. Host and process attributes are those of any machine or process that
  runs the system, server or browser; they include network addresses (IP addresses and ports, an IP address even when it
  is the request host), the browser's user agent and platform, and container, pod, cloud-resource and service-instance
  identifiers; they exclude the host names of the services the server calls, a request host that is a name with its
  port, and an opaque identifier generated only for telemetry; and the list is exhaustive. The query string of any
  request the system receives or makes is excluded, as is any part, encoding or digest of a listed value. The audit,
  access and activity records of PREETS-HIPAA-002, PREETS-HIPAA-004 and PREETS-HIPAA-008 may carry the identity claims
  of their actor and target and the client's network address, and no other listed value. The test runner's own output in
  an automated test run is not what the system emits, but the output and exported telemetry of the system's processes
  and pipelines that a test run starts are. A session identifier is the value a browser presents to name its session; an
  opaque per-session identifier generated only for telemetry is not one. Local development stays in scope for the reason
  the Rationale gives.
- Parent spec: [#742](https://github.com/PathableAI-org/Pre-ETS/issues/742), where the 2026-12-13 decisions were made.

## Acceptance criteria

1. Exported traces, metrics and logs from the server and from the browser contain none of the values the Description
   lists, other than the exceptions the Description makes for the audit, access and activity records that
   PREETS-HIPAA-002, PREETS-HIPAA-004 and PREETS-HIPAA-008 require.
2. Application log output, such as the console, contains none of the values the Description lists, whatever its
   destination, other than the exceptions the Description makes for the audit, access and activity records that
   PREETS-HIPAA-002, PREETS-HIPAA-004 and PREETS-HIPAA-008 require.
3. Criteria 1 and 2 hold in every environment the system runs in, including local development and the local verification
   mode.
4. Criteria 1 and 2 hold whatever produced the signal, including framework and library instrumentation.

## Verification Plan

Runtime telemetry and log assessment in the local verification mode, with synthetic users, in a run in which the browser
exports telemetry. Evidence covers sign-in, a request to a protected resource, a request with a query string, logout and
session expiry. It reads the exported server and browser traces, metrics and logs and the captured application log
output of the server and the browser. It shows that none of the following appears in them: the run's own credentials,
tokens, cookie values and session identifiers, sign-in values, query strings and identity claims; any part, encoding or
digest of any of them; and the host and process attributes, network addresses, user agent and platform of the machines
that ran it, apart from the exceptions the Description makes. The assessment is one-off, with its result recorded in the
pull request of each delivery that changes instrumentation, logging, or a dependency or framework that emits telemetry
or log output; it is not a durable test. Limits: each result holds only for the revision assessed, so a dependency or
framework upgrade that changes instrumentation is not covered until it is assessed; it covers only the staged flows, so
failure paths such as a denied or unavailable sign-in callback are not covered; browser evidence covers only what the
browser exports when it exports telemetry; it finds a digest only for the digest algorithms and encodings it searches;
it shows the output of a local process, not a deployed environment's telemetry pipeline or log destinations; and it
covers local development only where local development shares the local verification mode's instrumentation.

## Open questions

- "Local verification mode", "local development", "identity claims", "application log output" and "audit, access and
  activity records" have no glossary entry yet. The parent spec leaves glossary terms to another spec in its milestone.
- Which part of a listed value counts as "any part": any fragment, or only one from which the value, or the person,
  session or machine it belongs to, can be recovered or matched. The maintainer's wording sets no limit.
- Whether container-platform and cloud names, such as namespace, deployment, node and container names, a cloud account,
  region or availability zone, count as host identifiers under the exhaustive list.

## Related requirements

- [PREETS-HIPAA-003](PREETS-HIPAA-003.md) governs other PHI and free text in the same outputs; this requirement does not
  restate it.
- [PREETS-HIPAA-002](PREETS-HIPAA-002.md), [PREETS-HIPAA-004](PREETS-HIPAA-004.md) and
  [PREETS-HIPAA-008](PREETS-HIPAA-008.md) govern the audit, access and activity records, which may carry the identity
  claims of their actor and target and the client's network address.
- [PREETS-OPS-008](../../operations/diagnosis/PREETS-OPS-008.md), an operations expectation, keeps session and sign-in
  values out of its diagnostic records; this requirement extends that to every emitted output and does not restate it.
- [PREETS-OPS-002](../../operations/diagnosis/PREETS-OPS-002.md) and
  [PREETS-OPS-010](../../operations/diagnosis/PREETS-OPS-010.md), operations expectations, each keep some of these
  values out of their own diagnostics; this requirement does not restate them.
