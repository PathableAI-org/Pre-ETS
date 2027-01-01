---
id: PREETS-OPS-014
area: Diagnosis
serves:
  - PREETS-SECURITY-004
---

# Tell a sign-in the deployment refused to continue from an identity provider outage

## Description

When a sign-in stops because the running deployment itself refused to use a connection to the tenant's identity
provider, or to send a service credential over one, an operator can tell that the deployment refused, why it refused,
and which tenant the sign-in was for. An operator can tell such a refusal from an identity provider that did not answer.

The deployment refuses for at least one of two reasons: the connection would let someone who can observe or alter it
learn the credential, or the identity provider could not be verified to be the one the tenant configuration names. An
identity provider at a learned address that [PREETS-SECURITY-004](../../requirements/security/PREETS-SECURITY-004.md)
does not count as verified is refused for the second reason. A sign-in that fails for neither reason is not a refusal.
The expectation covers a sign-in stopped at any step, including before the browser is sent to the identity provider and
before there is a credential to send. It does not cover a connection that the hosting platform, rather than the
deployment, refuses.

The diagnostic never carries a service credential or any other value that
[PREETS-SECURITY-003](../../requirements/security/PREETS-SECURITY-003.md) keeps out of telemetry and logs.

## Rationale

Tenant files name the identity providers, and a start checks the tenant files themselves, never the providers they
name, as
[PREETS-OPS-006](../deployment/PREETS-OPS-006.md) says. A tenant whose identity provider cannot be reached over a
connection PREETS-SECURITY-004 allows therefore shows up only while the deployment runs, as sign-ins that fail for that
tenant. To an operator that looks like an outage of the identity provider, but the provider may be answering normally,
and waiting for it to recover fixes nothing. A connection that would expose the credential is usually fixed in the
tenant file or by whoever runs the provider. A provider that cannot be verified may be misconfigured, or may be an
impostor, which an operator must not mistake for an outage or work around. An operator who cannot tell which tenant is
affected cannot say whose configuration to look at. The diagnostic must not itself give away the credential that the
refusal protected.

[PREETS-OPS-008](PREETS-OPS-008.md) lets an operator tell which service did not answer; this expectation adds the case
where the deployment, not the service, ended the exchange.

## Sources

- [PREETS-SECURITY-004](../../requirements/security/PREETS-SECURITY-004.md), whose fourth criterion has a deployment
  not send a service's credential when it cannot reach the service over an allowed connection, and whose Rationale says
  that one outcome of a violation cannot fit every service, because tenant files name the identity providers.
- [#936](https://github.com/PathableAI-org/Pre-ETS/issues/936), which asked whether an identity provider connection
  refused after the start needs its own operations expectation.
- Decision: Maintainer decisions on 2026-12-23, made while planning this expectation. The maintainer accepted the two
  refusal reasons an operator tells apart, the tenant, that a refusal at any step of a sign-in is covered and one the
  hosting platform makes is not, and the rule on what no diagnostic record carries. The maintainer also narrowed
  [PREETS-OPS-008](PREETS-OPS-008.md) so that it does not report a refusal as an outage.

## Acceptance criteria

1. For each sign-in that stops because the deployment refused to use a connection to the tenant's identity provider, or
   to send a service credential over one, for a reason criterion 2 lists, an operator can tell that the deployment
   refused, and not that the identity provider did not answer.
2. For each such sign-in, an operator can tell the tenant and at least one of the following reasons that held: the
   connection would let someone who can observe or alter it learn the credential; or the identity provider could not be
   verified to be the one the tenant configuration names.
3. No diagnostic record of such a refusal carries a service credential or any other value PREETS-SECURITY-003 keeps out
   of telemetry and logs.
