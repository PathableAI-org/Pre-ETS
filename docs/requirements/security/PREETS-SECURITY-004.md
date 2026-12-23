---
id: PREETS-SECURITY-004
classifications:
  - Security
---

# Send a service credential only over a connection that is protected in transit

## Description

An auditor can rely on a deployment never exposing a service credential on the way to the service it calls. A service
credential is anything a deployment presents to a service so that the service accepts it, such as what its session
store, its collector or an identity provider asks for. These are examples, not the limit.

A connection over which a deployment sends a service credential must be at least one of the following:

- protected in transit;
- a same-machine connection.

The [glossary](../../../GLOSSARY.md) defines both. For a connection to be protected in transit:

- a private network alone is not enough;
- encryption that the hosting platform adds counts only if it meets the whole definition for the entire path between
  the two machines.

Whether a connection is a same-machine connection depends on where the service runs, never on a setting that says the
environment is local. The rule holds in every environment. A local environment meets it with plain services because
they run on the same machine; a deployed environment, staging included, gets no exception of its own.

A deployment must not send a service credential over any other connection, and must not fall back to one when it cannot
protect the connection it was configured to use. This requirement does not say whether the deployment then refuses to
start or refuses the connection: either meets it, as long as the credential is not sent.

The rule applies whether or not the connection also carries ePHI. A connection that carries no service credential is
outside it, and so is the browser's connection to the application.

## Rationale

Whoever learns a service credential can act as the deployment toward that service, such as by reading sessions,
sending false telemetry or completing sign-ins in its name. A connection that can be observed or altered gives the
credential away without leaving a trace in either system. Encryption alone does not prevent that: a deployment that
encrypts its connection to an impostor hands the credential to the impostor, so it verifies the service first.

A private network limits who is on the path but hides nothing from anyone who is, and platform encryption may cover
only part of the path or verify nothing about the service. Traffic that never leaves one machine crosses no network,
so there is no path between machines to protect. A setting that calls an environment local says nothing about where
its services run, so it cannot stand in for that fact. A fallback to an unprotected connection would give the
credential away exactly when someone is interfering with the protected one.

One outcome of a violation cannot fit every service. Tenant files name the identity providers, and
[PREETS-OPS-006](../../operations/deployment/PREETS-OPS-006.md) has tenant files never prevent a start.

This is a product decision, not a direct regulatory duty. HIPAA's transmission security standard, which is about ePHI,
informs it. [PREETS-INFRA-003](../infrastructure/PREETS-INFRA-003.md) protects network hops that contain ePHI, whether
or not a credential crosses them, so both requirements can apply to one connection and neither replaces the other.
[PREETS-SECURITY-003](PREETS-SECURITY-003.md) keeps credentials out of telemetry and logs, not off the network.

## Acceptance criteria

1. Every connection over which a deployment sends a service credential is at least one of the following:
   - protected in transit;
   - a same-machine connection.
2. A service that the deployment has not verified to be the one it was configured to reach receives no service
   credential, except over a same-machine connection.
3. A connection between two machines whose only protection is a private network, or platform encryption that does not
   meet the whole definition of protected in transit for the entire path between them, carries no service credential.
4. When a deployment cannot reach a service over a connection that criterion 1 allows, it does not send that service's
   credential, and does not fall back to a connection that criterion 1 does not allow.
5. Criteria 1 to 4 hold in every environment. A setting that says an environment is local exempts no connection.

## Verification Plan

A local check and a deployed environment support different claims, and neither replaces the other.

**What a local check can show.** Runtime observation at the application's boundary, with a synthetic credential for each
kind of service the deployment calls, shows how the application itself behaves. Evidence covers a service the
application can verify, one that offers no protection, one that cannot be verified as the configured service, and a
protected connection that fails while an unprotected one is available. The staged services must not be reached over a
same-machine connection as the application sees it, because the exception would otherwise allow what the check looks
for. It shows that the credential reaches only the first, and that a setting naming the environment local changes none
of this. Limits: it covers only the kinds of service staged, and shows nothing about where a deployed service runs or
about encryption a hosting platform adds.

**What needs evidence from a deployed environment.** A configuration assessment together with a deployed-environment
check shows, for each service the deployment sends a credential to, which part of criterion 1 its connection meets. For
a same-machine connection, the evidence shows that the service runs on the same machine and that the traffic stays
there. For a connection that relies on platform encryption, the application's own settings show nothing, so the
evidence comes from the platform and shows all of the following:

- which machines the encryption starts and ends on, and that no part of the path between the two machines is left out;
- that nobody who can observe or alter that path can learn the credential;
- that the service is verified as the one the deployment was configured to reach before the credential is sent.

Without all of these, the evidence supports no claim that the connection is protected in transit. Limits: each result
holds for the environment and configuration assessed, at the time it was assessed; a configuration assessment alone
does not show that the running environment matches it; and a platform provider's own statement shows what the platform
is designed to do, not that this deployment uses it that way.

## Open questions

- What a chosen hosting platform can supply as the evidence for platform encryption that the Verification Plan asks
  for. No platform is chosen yet.
- Whether a value issued for one person's sign-in, such as an authorization code or an access token, is a service
  credential when the deployment presents it to an identity provider. It lets its holder act for that person rather than
  as the deployment.
- Whether two virtual machines on one physical host count as one machine.
