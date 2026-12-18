---
id: PREETS-HIPAA-008
classifications:
  - Regulatory
---

# Authorized application emergency retrieval and session safeguards

## Owner / responsible boundary

Application authorization, identity, and record-access boundaries

## Description

The application must support emergency retrieval of ePHI under the approved emergency authorization. Emergency retrieval must do all of the following:

- identify the requester;
- keep to the tenant and record scope of that authorization;
- produce an audit record;
- preserve the accepted session safeguards.

[PREETS-HIPAA-002](PREETS-HIPAA-002.md) and [PREETS-HIPAA-004](PREETS-HIPAA-004.md) state the identity, access and
audit safeguards in general, and the [session requirements](../session/) state session behavior; this requirement
applies them to emergency retrieval.
Emergency retrieval does not expand the owner-only ordinary access that
[PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) defines.

## Rationale

Emergency retrieval reaches protected records outside ordinary owner-only access. Participants and auditors rely on it reaching only what an authorized requester may retrieve, and on each retrieval being traceable to that requester. A failure discloses a participant's records to someone without emergency authority, or leaves an emergency disclosure that no one can attribute.

HIPAA's access control standard asks for an emergency access procedure and, as an addressable specification,
automatic logoff. HIPAA sets no universal idle-timeout value; the session requirements own the product's timeout
policy, and this requirement adds none. These obligations are regulatory requirements: they serve those specifications, a direct regulatory duty wherever HIPAA applies to a deployment, as a covered entity or business associate, and to the data concerned, which is assessed apart from this requirement; for the rest of the data the product handles as PHI, they are a product decision informed by the regulation. Each criterion translates them into a software outcome; the regulation does not prescribe each outcome.

## Sources

- [HIPAA Security Rule, 45 CFR 164.312(a)(2)(ii) and (iii): emergency access procedure and automatic logoff](https://www.ecfr.gov/current/title-45/section-164.312)

## Acceptance criteria

1. A requester who holds the approved emergency authorization retrieves the protected data within that authorization's tenant and record scope through the application path, with individually traceable identity. Each emergency retrieval produces an audit record, whatever the approved risk-based audit coverage selects.
2. An emergency retrieval request is denied without revealing protected contents if any of the following is true:
   - the requester does not hold the approved emergency authorization;
   - the request is outside that authorization's tenant and record scope;
   - the authorization has expired;
   - the authorization has been revoked.

   Emergency retrieval does not expand ordinary owner-only permissions.

3. The application applies the accepted protected-access and session-expiration requirements to the emergency path. Heartbeat recovery does not restore expired authorization.

## Open questions

The approved emergency authorization is not yet decided. Emergency authorization contract, grant/revocation propagation, eligible records including incomplete/deleted records, access to incomplete work after interruption, and the retrieval interface. Human emergency authority, request approval, and automatic-logoff assessment are deferred operational work; no new end-user emergency interface is selected.

## Verification Plan

Application/HTTP evidence demonstrates emergency retrieval within the approved emergency authorization, with individually traceable identity and an audit record for every retrieval. It covers out-of-scope, cross-tenant, expired, revoked, and unauthorized requests plus session loss/recovery. Emergency authorization and eligible-record scope remain verification conditions; recovery of the deployed infrastructure does not establish emergency authorization; and this evidence neither grants ordinary coach access nor establishes human emergency procedures or HIPAA compliance.

Unresolved verification conditions follow the Open questions.
