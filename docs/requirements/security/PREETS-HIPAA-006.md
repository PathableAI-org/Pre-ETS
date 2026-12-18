---
id: PREETS-HIPAA-006
classifications:
  - Regulatory
---

# Application confidentiality in client storage and data handling

## Owner / responsible boundary

Application, client-storage, and application key-access boundaries

## Description

The application must protect ePHI with the approved application confidentiality safeguards, including when
authenticated access is lost, in all of the following:

- its inputs;
- client storage;
- exports;
- transfers.

Access loss and its recovery are as the [session requirements](../session/) define them. Protection of deployed
storage, transport and their keys belongs to [PREETS-INFRA-003](../infrastructure/PREETS-INFRA-003.md), not to this
requirement.

## Rationale

Under the product's assumption that its data is ePHI, a participant's protected information can leak from the browser or from the application's own copies even when the infrastructure beneath is protected. A failure lets someone without the right to that information read it on a shared device after the user leaves, or in a cached, exported or transferred copy.

HIPAA's encryption and decryption specification, under the access control standard, and its transmission security
standard ask for this protection; encryption is addressable. An addressable specification, under 45 CFR 164.306(d), is implemented when an assessment finds it reasonable and
appropriate; otherwise the reason is documented and an equivalent alternative is implemented when reasonable and
appropriate. Addressable does not mean optional. These obligations are regulatory requirements: they serve those standards, a direct regulatory duty wherever HIPAA applies to a deployment, as a covered entity or business associate, and to the data concerned, which is assessed apart from this requirement; for the rest of the data the product handles as PHI, they are a product decision informed by the regulation. Each criterion translates them into a software outcome; the regulation does not prescribe each outcome.

## Sources

- [HIPAA Security Rule, 45 CFR 164.312(a)(2)(iv) and (e): encryption and decryption, and transmission security](https://www.ecfr.gov/current/title-45/section-164.312)
- [HIPAA Security Rule, 45 CFR 164.306(d): required and addressable implementation specifications](https://www.ecfr.gov/current/title-45/section-164.306)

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

## Verification Plan

Application/client and transport observations with synthetic protected data demonstrate the approved application confidentiality safeguards for browser caches/storage, supported exports, transfers, and application key access, including access loss, connectivity recovery, and subsequent shared-device use. Denied identities cannot access protected application contents or keys. Cache lifecycle and access-loss policies bound the claim; this evidence does not establish backup or platform key-management safeguards, or HIPAA compliance.

Unresolved verification conditions follow the Open questions.
