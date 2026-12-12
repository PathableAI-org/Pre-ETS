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
- preserve the accepted session safeguards.

## Rationale

Emergency retrieval needs a defined software authorization path; its existence does not grant emergency rights to ordinary coaches or supervisors.

## Sources

- Source: [45 CFR 164.312(a)(2)(ii), (iii)](https://www.ecfr.gov/current/title-45/section-164.312). Reviewed 2026-10-09; rechecked 2026-10-10.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.

## Acceptance criteria

1. A requester who holds the approved emergency authorization retrieves the protected data within that authorization's tenant and record scope through the application path, with individually traceable identity and with the retrieval recorded within the approved risk-based audit coverage.
2. An emergency retrieval request is denied without revealing protected contents if any of the following is true:
   - the requester does not hold the approved emergency authorization;
   - the request is outside that authorization's tenant and record scope;
   - the authorization has expired;
   - the authorization has been revoked.

   Emergency retrieval does not expand ordinary owner-only permissions.

3. The application applies the accepted protected-access and session-expiration requirements to the emergency path. Heartbeat recovery does not restore expired authorization.

## Open questions

The approved emergency authorization is not yet decided. Emergency authorization contract, grant/revocation propagation, eligible records including incomplete/deleted records, access to incomplete work after interruption, and the retrieval interface. Human emergency authority, request approval, and automatic-logoff assessment are deferred operational work; no new end-user emergency interface is selected.

## Related requirements

- [PREETS-HIPAA-002](PREETS-HIPAA-002.md) and [PREETS-HIPAA-004](PREETS-HIPAA-004.md) define identity/access and software audit safeguards.
- [PREETS-ONSITE-005](../on-site-job-coaching/PREETS-ONSITE-005.md) retains owner-only ordinary access.
- [Session requirements](../session/) remain authoritative for session behavior.

## Verification Plan

Application/HTTP evidence demonstrates emergency retrieval within the approved emergency authorization, with individually traceable identity and recording within the approved risk-based audit coverage. It covers out-of-scope, cross-tenant, expired, revoked, and unauthorized requests plus session loss/recovery. Emergency authorization and eligible-record scope remain verification conditions; this evidence neither grants ordinary coach access nor establishes human emergency procedures.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
