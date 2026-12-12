---
id: PREETS-HIPAA-006
classifications:
  - Regulatory
---

# Application confidentiality in client storage and data handling

## Owner / responsible boundary

Application, client-storage, and application key-access boundaries

## Description

The application must protect ePHI with the approved application confidentiality safeguards, including after
authenticated access is lost, in all of the following:

- its inputs;
- client storage;
- exports;
- transfers.

## Rationale

Under the product's assumption that its data is ePHI, a participant's protected information can leak from the browser or from the application's own copies even when the infrastructure beneath is protected. A failure lets someone without the right to that information read it on a shared device after the user leaves, or in a cached, exported or transferred copy.

## Sources

- Source: [45 CFR 164.312(a)(2)(iv), (e)](https://www.ecfr.gov/current/title-45/section-164.312). Reviewed 2026-10-09; applicability follows the shared HIPAA scope linked below.
- Scope decision: Maintainer direction (2026-10-10) retains supporting software capabilities and separates infrastructure from application requirements.
- Decision: Maintainer decision on 2026-12-12 removes displays from the data handling this requirement protects; no display criterion is added.
- Decision: Maintainer decision on 2026-12-12 has the Rationale state the consequence to whoever relies on this requirement instead of its scope or history; the contract is unchanged.

## Acceptance criteria

1. The application applies the approved application confidentiality safeguards (encryption or an approved alternative) to ePHI in all of the following:
   - browser storage and caches;
   - application-managed copies;
   - exports;
   - transfers.

   Application connections use the protected infrastructure interfaces; this criterion does not introduce an export feature.

2. Unsaved values and disabled-form data remain subject to the approved application confidentiality safeguards through all of the following:
   - logout;
   - session expiry;
   - connectivity failure and recovery;
   - shared-device use.

   Heartbeat recovery does not restore expired authorization.

3. Application access to protected data and any keys it uses is limited to authorized identities and paths; application behavior does not bypass deployed storage/transport protections.

## Open questions

The approved application confidentiality safeguards are not yet decided. Permitted browser persistence, cache lifecycle, application key-access behavior, and handling of incomplete values after access loss. Approval of encryption/alternative treatment, key-custody staffing, and human device procedures remain deferred operational work.

## Related requirements

- [PREETS-INFRA-003](../infrastructure/PREETS-INFRA-003.md) owns infrastructure storage, transport, and key-access protection.
- Accepted [session requirements](../session/) define access loss and recovery.

## Verification Plan

Application/client and transport observations with synthetic protected data demonstrate the approved application confidentiality safeguards for browser caches/storage, supported exports, transfers, and application key access, including access loss, connectivity recovery, and subsequent shared-device use. Denied identities cannot access protected application contents or keys. Cache lifecycle and access-loss policies bound the claim; this evidence does not establish backup or platform key-management safeguards.

Unresolved verification conditions follow the Open questions and shared context.

## Shared context

The [HIPAA scope, regulatory basis, and software boundaries](../context/hipaa.md) qualify this contract.
