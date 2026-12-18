---
id: PREETS-HIPAA-002
classifications:
  - Regulatory
---

# Authorized access and authenticated identity

## Owner / responsible boundary

Application authorization and identity owners

## Description

ePHI may be accessed only by a person or program that meets all of the following:

- the person or program is authorized under the approved access-rights policy;
- its identity is verified under the approved authentication assurance;
- its user identification is individually traceable.

The approved access-rights policy includes the owner-only ordinary access that
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) defines. An operational need, such as support,
supervision or an emergency, grants a coach, supervisor or support staff member no access beyond that policy; a software
path that serves one needs its own approved scope and authorization. Access to the deployed infrastructure grants no
access to ePHI through the application.

## Rationale

HIPAA's access control standard requires allowing access to ePHI only to authorized people and programs, with unique user identification for identifying and tracking each user, and its person or entity authentication standard requires procedures that verify that whoever seeks access is the one claimed. This contract states the software outcomes the product chose to serve those standards. Under the product's assumption that its data is ePHI, a failure exposes or changes a participant's protected information for someone without the right to it, or leaves an auditor unable to tell which person accessed or changed a record.

Each criterion is a product decision informed by those standards: it translates them into a software outcome and does not claim that the regulation prescribes it. Whether the standards bind a deployment as a direct regulatory duty depends on its covered-entity or business-associate role, which is assessed apart from this requirement.

## Sources

- [HIPAA Security Rule, 45 CFR 164.312(a)(1), (a)(2)(i) and (d): access control, unique user identification, and person or entity authentication](https://www.ecfr.gov/current/title-45/section-164.312)

## Acceptance criteria

1. A direct read or mutation of ePHI by a person or program succeeds if, and only if, all of the following are true:
   - the identity of that person or program is verified under the approved authentication assurance;
   - that person or program holds the right to that read or mutation under the approved access-rights policy;
   - the read or mutation is within the tenant that right belongs to.

2. A request from an identity whose access is denied or revoked under the approved access-rights policy reveals no protected contents and makes no mutation, including a request that bypasses the user interface.
3. Each human user holds a unique identifier that identifies that person and tracks that person's access to ePHI. Access and activity records distinguish different people, including users in the same tenant; a shared account that cannot distinguish its individual users does not satisfy this criterion.

## Open questions

The approved access-rights policy does not yet decide role grants, revocation propagation, or privileged support access.

The approved authentication assurance, the strength of identity verification that access requires, is not yet decided.

## Verification Plan

Application/HTTP evidence demonstrates enforcement for authorized, unauthorized, cross-tenant, and revoked identities on direct reads and mutations. Identity and activity observations distinguish individual human users within one tenant. The approved access-rights policy and the approved authentication assurance bound the claim; software evidence does not establish operational authorization procedures, the legal sufficiency of either policy, or HIPAA compliance.

Unresolved verification conditions follow the Open questions.
