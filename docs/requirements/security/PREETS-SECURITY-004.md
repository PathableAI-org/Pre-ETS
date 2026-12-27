---
id: PREETS-SECURITY-004
classifications:
  - Security
---

# Send a service credential only over a connection that is protected in transit

## Description

An auditor can rely on a deployment never exposing a service credential on the way to the service it calls. A service
credential is a credential the deployment presents to a service so that the service accepts it, such as the one its
session store, its collector or an identity provider asks for, or a value issued for one person's sign-in that the
deployment presents to an identity provider. These are examples, not the limit.

A connection over which a deployment sends a service credential must be at least one of the following:

- protected in transit;
- a same-machine connection.

A connection is protected in transit only if all of the following hold for its whole protected path:

- nobody who can observe or alter the connection can learn the credential;
- the service is verified to be the one the deployment was configured to reach before the credential is sent.

The protected path runs from the machine the container runs on to the machine the service runs on, with one exception:
when another organization runs the service and the hosting platform does not carry the path to it, the protected path
ends where that organization accepts the connection.

Either the deployment or the platform encryption that protects the connection may verify the service. A private network
alone meets neither condition. Encryption that the hosting platform adds counts only if it meets both for the whole
protected path.

A service may tell the deployment where to send a service credential, whether to itself or to another service, as an
identity provider's published description of itself does. The service at such a learned address counts as the one the
deployment was configured to reach only if at least one of the following holds:

- the address came from a verified service, and nobody could have altered it on the protected path of the connection it
  came over;
- the address came over a same-machine connection.

This holds even when the connection the address came over carries no service credential. It does not cover looking up
the network address of a service's name.

Whether a connection is a same-machine connection depends on where the service runs and the path its traffic takes,
never on a setting that says the environment is local. The rule holds in every environment. Local development and the
local verification mode meet it with plain services because those run on the same machine: a developer's own computer is
one machine, together with any virtual machine on it that runs its local services. In a deployed environment, each virtual machine must be considered a
machine of its own, even when several run on one physical host. A deployed environment, staging
included, gets no exception of its own.

A deployment must not send a service credential over any other connection, and must not fall back to one when it cannot
protect the connection it was configured to use. This requirement does not say whether the deployment then refuses to
start or refuses the connection: either meets it, as long as the credential is not sent.

The rule applies whether or not the connection also carries ePHI. Apart from what it says of learned addresses, a
connection that carries no service credential is outside it, and so is the browser's connection to the application.

## Rationale

Whoever learns a service credential can act as the deployment toward that service, such as by reading sessions or
sending false telemetry, or can act as the person whose sign-in it was issued for. A connection that can be observed or
altered gives the credential away without leaving a trace in either system. Encryption alone does not prevent that: a
deployment that encrypts its connection to an impostor hands the credential to the impostor, so the service is verified
first. A learned address that someone could have altered, or that an impostor gave, leads to the impostor just as well.
Looking up a name is different: a service verified by its name is still the right one whatever network address the
lookup returned.

A private network limits who is on the path but hides nothing from anyone who is, and platform encryption may cover only
part of the path or verify nothing about the service. Traffic that never leaves one machine crosses no network, so there
is no path between machines to protect. Where another organization runs the service, the path behind its entry point is
that organization's to protect, and nobody outside it can see it. A setting that calls an environment local says nothing
about where its services run, so it cannot stand in for that fact. A fallback to an unprotected connection would give
the credential away exactly when someone is interfering with the protected one.

One outcome of a violation cannot fit every service. Tenant files name the identity providers, and
[PREETS-OPS-006](../../operations/deployment/PREETS-OPS-006.md) has a start check the tenant files
themselves, never the providers they name.

This is a product decision, not a direct regulatory duty. HIPAA's transmission security standard, which is about ePHI,
informs it. [PREETS-INFRA-003](../infrastructure/PREETS-INFRA-003.md) protects network hops that contain ePHI, whether
or not a credential crosses them, so both requirements can apply to one connection and neither replaces the other.
[PREETS-SECURITY-003](PREETS-SECURITY-003.md) keeps credentials out of telemetry and logs, not off the network.

## Acceptance criteria

1. Every connection over which a deployment sends a service credential is at least one of the following:
   - protected in transit;
   - a same-machine connection.
2. A service that has not been verified to be the one the deployment was configured to reach receives no service
   credential, except over a same-machine connection. A service at a learned address has been verified to be that one
   only if at least one of the following also holds:
   - the address came from a verified service, and nobody could have altered it on the protected path of the connection
     it came over;
   - the address came over a same-machine connection.
3. A connection between two machines whose only protection is a private network, or platform encryption that does not
   make it protected in transit for its whole protected path, carries no service credential.
4. When a deployment cannot reach a service over a connection that criterion 1 allows, it does not send that service's
   credential, and does not fall back to a connection that criterion 1 does not allow.
5. Criteria 1 to 4 hold in every environment. A setting that says an environment is local exempts no connection.

## Verification Plan

A local check and a deployed environment support different claims, and neither replaces the other.

**What a local check can show.** Runtime observation at the application's boundary, with a synthetic credential for each
kind of service the deployment calls, shows how the application itself behaves toward services that stand in for ones on
another machine. Evidence covers a service that is verified over a protected connection, one that offers no protection,
one that cannot be verified as the configured service, one at a learned address that someone could have altered, one at
a learned address that came from a service that was not verified, and a protected connection that fails while an
unprotected one is available. It shows that the credential reaches only the first, and that a setting naming the
environment local changes none of this. Limits: the stand-ins may run on the same machine as the application, so the
check shows how the application treats a service it takes to be on another machine, not a connection between two
machines; it covers only the kinds of service staged; and it shows nothing about where a deployed service runs or about
encryption a hosting platform adds.

**What needs evidence from a deployed environment.** A configuration assessment together with a deployed-environment
check shows, for each service the deployment sends a credential to, which part of criterion 1 its connection meets. For
a same-machine connection, the evidence shows that the service runs on the same machine and that the traffic stays
there. For a connection that relies on platform encryption, the application's own settings show nothing, so the evidence
comes from the platform and shows all of the following:

- where the encryption starts and ends, and that no part of the protected path is left out;
- that nobody who can observe or alter that path can learn the credential;
- that the service is verified as the one the deployment was configured to reach before the credential is sent.

Without all of these, the evidence supports no claim that the connection is protected in transit.

For each learned address the deployment sends a credential to, the evidence also shows which part of criterion 2's
condition the address meets. When the connection it came over relies on platform encryption, the same platform evidence
covers that connection, and also shows that nobody could have altered the address on its protected path.

Limits: each result holds for the environment and configuration assessed, at the time it was assessed; a configuration
assessment alone does not show that the running environment matches it; a platform provider's own statement shows what
the platform is designed to do, not that this deployment uses it that way; and nothing here shows how another
organization protects a credential behind the point where it accepts the connection.

## Open questions

- What a chosen hosting platform can supply as the evidence for platform encryption that the Verification Plan asks
  for. No platform is chosen yet.
