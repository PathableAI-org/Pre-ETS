---
id: PREETS-SESSION-002
classifications:
  - Functional
---

# Tenant-configured OIDC authentication

## Description

A sign-in must authenticate the user through the OIDC identity provider configured for the resolved tenant, whose
configuration is retrieved as [PREETS-TENANT-004](../tenant/PREETS-TENANT-004.md) sets. The
application must not provide its own username/password sign-in experience.

## Rationale

The tenant identity provider owns authentication mechanisms.

## Acceptance criteria

1. Tenant configuration contains enough non-secret OIDC integration settings and, when needed, server-only secret lookup keys to initiate and complete authentication under PREETS-SECURITY-001.
2. Authentication uses the resolved tenant’s integration rather than another tenant’s configuration.
   Integration follows the OIDC contract and tenant configuration without coupling application policy
   to a particular identity-provider vendor.
3. Users are directed to the identity provider for authentication; the application does not collect local username/password credentials.

## Open questions

None.

## Verification Plan

OIDC contract/integration checks establish tenant-specific initiation, callback validation, and failed authentication outcomes. Browser Gherkin establishes delegation and the user journey; configuration-boundary checks establish required integration information.

Microsoft integration is a first-class scenario alongside the current local Compose Keycloak environment.
Apply the same behavioral expectations to each integration, including fresh-authentication evidence under
PREETS-SESSION-013. Local Keycloak execution alone does not establish Microsoft compatibility; a real
Microsoft execution and any relevant broker-chain behavior must be assessed before claiming support.
Provider-specific configuration/fixtures do not change the common application contract.

Where this requirement's evidence involves sign-in, application evidence must establish real OIDC redirects, callbacks,
session creation, tenant binding, and recovery. Controlled authentication seams may support other outcomes only with
independently established authentication behavior and documented assumptions. Fabricated store records do not establish
login. Browser observations are needed for user experience; finite application observations do not establish every
environment. Redis, browser messaging APIs, framework files, component reuse, and local Keycloak are context rather than
required technologies, and implementation mechanisms and CI scheduling are outside this requirement.

Compatibility evidence is provider-neutral, against the repository's Compose Keycloak service and its tracked realm,
which are the current development and test environment. Passing local Keycloak scenarios does not establish Microsoft
behavior or universal OIDC-provider compatibility. Microsoft scenarios are a limitation accepted by maintainer decision:
they stay outstanding until a real client is available for discovery of the Microsoft product, tenant and any broker
topology, and Microsoft compatibility is unverified and unclaimed. A broker chain needs its own freshness evidence
before compatibility is claimed.

Unresolved verification conditions follow the Open questions above.
