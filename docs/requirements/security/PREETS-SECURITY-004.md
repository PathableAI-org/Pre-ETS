---
id: PREETS-SECURITY-004
classifications:
  - Security
---

# Send a service credential only over a connection that is protected in transit

## Description

An auditor can rely on a deployment in a deployed environment never exposing a service credential on the way to the
service it calls. A service credential is a credential the deployment presents to a service so that the service accepts
it, such as the one its session store, its collector or an identity provider asks for, or a value issued for one
person's sign-in that the deployment presents to an identity provider. These are examples, not the limit.

A connection over which a deployment sends a service credential must be at least one of the following:

- protected in transit;
- a same-machine connection;
- a local development connection.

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
- the address came over a same-machine connection;
- the address came over a local development connection.

This holds even when the connection the address came over carries no service credential. It does not cover looking up
the network address of a service's name.

Whether a connection is a same-machine connection depends on where the service runs and the path its traffic takes,
never on which environment the deployment is in. A developer's own computer is one machine, together with any virtual
machine on it that runs its local services. Any other virtual machine must be considered a machine of its own, even when
several run on one physical host.

An environment must be considered a local development environment if the deployment's system configuration says that it
is one, and a deployed environment if the system configuration says that. Nothing else about the deployment decides it.

An address must be considered to ask for a protected connection if it says that the connection must be encrypted. Any
other address must be considered to ask for an unprotected connection. Each address decides only for the connection made
to it.

A connection must be considered a local development connection if all of the following hold:

- the deployment is in a local development environment;
- the address it uses, whether configured or learned, asks for an unprotected connection;
- the deployment is not falling back to that address from a protected connection that failed.

A connection must not be considered a local development connection if any of those conditions does not hold. The service
may run on any machine.

A credential must be considered a development credential if a local development environment uses it to reach a service
or to sign in. A development credential may be published with the code.
[PREETS-SECURITY-001](PREETS-SECURITY-001.md) and [PREETS-SECURITY-003](PREETS-SECURITY-003.md) still apply to it. A
development credential must not let its holder do any of the following:

- use a deployed environment;
- read, add to or change anything a service holds for a deployed environment.

A connection to an address that asks for a protected connection, whether configured or learned, must not carry a service
credential unless the connection is protected in transit. This holds for a same-machine connection too, whichever
environment the deployment is in. If such a connection fails, the deployment must not send the credential to an address
that asks for an unprotected connection instead. This requirement does not say whether the deployment then refuses to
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
that organization's to protect, and nobody outside it can see it.

A developer needs services, users and credentials that are ready to use, and should have to think about protecting a
connection only when their work is about that. Development credentials are tools: they can be published with the code,
and whoever learns one gains nothing. That holds only while none of them opens anything of a deployed environment's, so
the exception comes with that rule. A connection a developer does configure as protected behaves as it would in a
deployed environment, so what they test there is what a deployment does. The system configuration says which environment
a deployment is in, so an auditor can read whether a deployment may use the exception. A fallback to an unprotected
connection would give the credential away exactly when someone is interfering with the protected one, and in local
development it would hide a broken protected connection until it was deployed.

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
   - a same-machine connection;
   - a local development connection.
2. A service that has not been verified to be the one the deployment was configured to reach receives no service
   credential, unless its address asks for an unprotected connection and the connection to it is a same-machine
   connection or a local development connection. A service at a learned address has been verified to be that one only if
   at least one of the following also holds:
   - the address came from a verified service, and nobody could have altered it on the protected path of the connection
     it came over;
   - the address came over a same-machine connection;
   - the address came over a local development connection.
3. In a deployed environment, a connection between two machines whose only protection is a private network, or platform
   encryption that does not make it protected in transit for its whole protected path, carries no service credential.
4. When a deployment cannot reach a service over a connection that criterion 1 allows, it does not send that service's
   credential. A connection to an address that asks for a protected connection carries no service credential unless it
   is protected in transit, a same-machine connection included. When such a connection fails, the credential is not sent
   to an address that asks for an unprotected connection instead, a same-machine connection included.
5. Whoever holds a development credential can do none of the following with it:
   - use a deployed environment;
   - read, add to or change anything a service holds for a deployed environment.

## Verification Plan

A local check and a deployed environment support different claims, and neither replaces the other.

**What a local check can show.** Runtime observation at the application's boundary, with a synthetic credential for each
kind of service the deployment calls, shows how the application itself behaves toward services that stand in for ones on
another machine. With a system configuration that says the environment is a deployed one, evidence covers a service that
is verified over a protected connection, one that offers no protection, one that cannot be verified as the configured
service, one at a learned address that someone could have altered, one at a learned address that came from a service
that was not verified, and a protected connection that fails while an unprotected one is available. It shows that the
credential reaches only the first. With a system configuration that says the environment is a local development one,
evidence shows that the credential reaches a service whose address asks for an unprotected connection, at a configured
and at a learned address, and that it does not reach a service whose address asks for a protected connection when that
service cannot be verified or when that connection fails while an unprotected one is available. Limits: the stand-ins
may run on the same machine as the application, so the check shows how the application treats a service it takes to be
on another machine, not a connection between two machines; it covers only the kinds of service staged; and it shows
nothing about where a deployed service runs or about encryption a hosting platform adds.

**What needs evidence from a deployed environment.** A configuration assessment shows which environment the system
configuration of each deployment says it is in. An assessment of the development credentials, those published with the
code included, shows that no deployed environment accepts one and that none lets its holder read, add to or change what
a service holds for a deployed environment. A configuration assessment together with a deployed-environment check shows,
for each service the deployment sends a credential to, which part of criterion 1 its connection meets. For a
same-machine connection, the evidence shows that the service runs on the same machine and that the traffic stays there.
For a connection that relies on platform encryption, the application's own settings show nothing, so the evidence comes
from the platform and shows all of the following:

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

- Which environment a deployment is in when its system configuration does not say, or whether such a system
  configuration is invalid.
- What a chosen hosting platform can supply as the evidence for platform encryption that the Verification Plan asks for.
  No platform is chosen yet.
