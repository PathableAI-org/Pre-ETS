---
id: PREETS-SECURITY-001
classifications:
  - Security
---

# Exclude secret material from tenant configuration

## Owner / responsible boundary

Tenant configuration producers and frontend configuration contract

## Description

Tenant configuration is a non-secret application configuration artifact. Secret material, such as a credential, private
key or token, must be obtained through a separate server-only mechanism. Secret material must not be included in tenant
configuration. A secret that a capability needs must be represented in on-disk tenant configuration only by a non-secret
lookup key for that secret. A vendor-agnostic server-only secrets provider must resolve that key to the secret value. A
provider credential or a resolved secret value must not be part of tenant configuration.

## Rationale

Returning complete parsed configuration is compatible with confidentiality only if the configuration contains no
credentials or secret key material. Server-only secret resolution must remain outside this configuration. Each secret a capability depends on is one more
value that could leak. Consumers of tenant configuration, such as [PREETS-TENANT-004](../tenant/PREETS-TENANT-004.md),
receive it whole, and ingress protection under [PREETS-INFRA-001](../infrastructure/PREETS-INFRA-001.md) does not make
its content safe.

## Acceptance criteria

1. Tenant configuration contains no passwords, client secrets, private keys, access tokens, or other credentials
   or secret key material.
2. Any authentication capability requiring secrets obtains them separately from the tenant configuration. Tenant
   files contain only non-secret lookup keys when secrets are needed; a vendor-agnostic server-only provider
   resolves them. Provider credentials and resolved secrets are absent from tenant configuration.

## Design constraints

The maintainer explicitly approved these design choices.

- Secret references are lookup keys, not embedded secret values or access credentials.
- Keep the provider contract vendor-agnostic. Concrete provider selection and integration belong to later cloud
  infrastructure delivery; no vendor SDK, credential scheme, or key format is selected here.

## Open questions

- How will externally managed configuration producers integrate the shared schema validation, and how will
  secret material placed inside otherwise allowed text fields be controlled? The planned runtime and CI checks
  do not establish the safety of all externally supplied content.

## Verification Plan

Semantic configuration and data-flow assessment and externally meaningful configuration validation must establish absence of secret-bearing configuration fields, separation of server-only secret resolution, and absence of synthetic resolved secrets and provider credentials in tenant configuration. Evidence must consider field meaning and nested structures rather than names alone; a separate server-only secret provider is compatible with this contract.

Fixture conformance and validator behavior do not establish safety of every externally managed or deployed configuration. Schema enforcement cannot detect every secret pasted into allowed text. Concrete provider integration remains deferred; the producer/content-control questions in Open questions limit the claim.
