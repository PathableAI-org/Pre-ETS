# Session admission

Every request to a protected resource needs a valid session of the tenant the request is for. Admission runs after
tenant resolution, compares the session's tenant with the request's resolved tenant, and ends the request admitted,
forbidden, unauthenticated or session unavailable. A protected handler runs only for an admitted request, as the session's user in the
request's tenant. What a refused request gets back depends on whether it is a document entry, an action or another
application request, as the glossary defines them. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#sessions).

Actors: a request, which carries at most one session; the user that session is bound to; and the tenant tenant
resolution gives the request.

## Claim map

| ID               | Claim                                                                                                                                                                                                  | Shape       | Serves                                                                 | Held by                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| SPEC-SESSION-001 | No handler that is not designated public ever runs for a request that admission has not admitted                                                                                                       | Order       | PREETS-SESSION-001 AC1, AC3; PREETS-SESSION-007 AC1                    | [pipeline.md](../request/pipeline.md); rules.md for the designated list                                        |
| SPEC-SESSION-002 | No request is admitted unless tenant resolution has resolved it first                                                                                                                                  | Order       | PREETS-SESSION-005 AC3, AC4                                            | [pipeline.md](../request/pipeline.md)                                                                          |
| SPEC-SESSION-003 | Every request to a protected resource that reaches admission ends in exactly one admission outcome: admitted, forbidden, unauthenticated or session unavailable                                        | Computation | PREETS-SESSION-005; PREETS-SESSION-007; PREETS-SESSION-006 AC4; design | admission.md                                                                                                   |
| SPEC-SESSION-004 | A request whose session's tenant differs from its resolved tenant is never admitted                                                                                                                    | Computation | PREETS-SESSION-005 AC2                                                 | admission.md                                                                                                   |
| SPEC-SESSION-005 | A request's admission outcome never depends on anything but whether its session is valid, whether the session store can answer for it, and whether its session's tenant alias is its resolved tenant's | Computation | PREETS-SESSION-005 AC1, AC4; PREETS-SESSION-003 AC3                    | admission.md                                                                                                   |
| SPEC-SESSION-006 | Whether a request ends unauthenticated never depends on its resolved tenant or on the tenant its session names                                                                                         | Computation | PREETS-SESSION-007 AC1; design                                         | admission.md                                                                                                   |
| SPEC-SESSION-007 | An admitted request always runs as its session's user, in its resolved tenant                                                                                                                          | Computation | PREETS-SESSION-003 AC3; PREETS-SESSION-005 AC3                         | admission.md; rules.md for what the handler runs with                                                          |
| SPEC-SESSION-008 | An action that ends unauthenticated always gets HTTP 401 and never starts sign-in                                                                                                                      | Computation | PREETS-SESSION-007 AC1                                                 | responses.md                                                                                                   |
| SPEC-SESSION-009 | A request that ends forbidden always gets HTTP 403, whatever resource it asks for                                                                                                                      | Computation | PREETS-SESSION-005 AC2                                                 | responses.md                                                                                                   |
| SPEC-SESSION-010 | A request that ends forbidden or unauthenticated never gets back what a protected handler serves, whatever resource it asks for                                                                        | Computation | PREETS-SESSION-001 AC1; PREETS-SESSION-007 AC3                         | responses.md; rules.md for what refusal responses hold                                                         |
| SPEC-SESSION-041 | An unauthenticated request starts sign-in only when it is a document entry                                                                                                                             | Computation | PREETS-SESSION-007 AC1; PREETS-SESSION-004 AC2; design                 | responses.md; rules.md for which requests are document entries                                                 |
| SPEC-SESSION-042 | Every unauthenticated document entry starts its tenant's sign-in                                                                                                                                       | Computation | PREETS-SESSION-004 AC1                                                 | responses.md; rules.md for which requests are document entries; [sign-in](../sign_in/README.md) for its tenant |

The public resources other than assets and the status endpoint take a resolved tenant (PREETS-SESSION-001 AC2) because the
pipeline classes their handlers tenant-dependent, so SPEC-TENANT-007 in
[tenant-resolution](../tenant_resolution/README.md) holds it for them.

## Limits

- **Alloy checks are exhaustive within their scope.** admission.md says why scope 2 tells apart every case its claims
  name; responses.md and the pipeline are fixed tables, so their checks read every cell.
- **What an admitted request's handler runs with, the designated list, what refusal responses hold and which requests
  are document entries are rules, not models.** rules.md names the resources each
  public handler stands for, says that no public resource holds protected information, and says which requests are
  document entries, reviewed and not tool-checked. That a real resource is classed under the right handler, and a real
  request under the right kind, is for the code to show.
- **Assumed, not modeled:** a session's tenant is the tenant its sign-in began under, and its user is the user who
  signed in (PREETS-SESSION-003 AC1, AC2), as [sign-in](../sign_in/README.md) specifies. A session holds one user and
  one tenant.
- **Not modeled:** session lifetime, expiry and renewal, which [session_lifetime](../session_lifetime/README.md)
  specifies; a session that expires between admission and the action
  reading it, which the requirements accept may answer an action with sign-in instead of 401 (PREETS-SESSION-007);
  sign-in and fresh authentication, in [sign-in](../sign_in/README.md); coordination between tabs, in [tab coordination](../tab_coordination/README.md); and other access checks after
  admission.
- **Not covered:** that a request to a public resource never creates a session (PREETS-SESSION-001 AC2); what recovery
  content says and how it is presented (PREETS-SESSION-007 AC2, AC4); the forbidden page's content; and what a refused
  action leaves in the page's document (PREETS-SESSION-007 AC3), which browser scenarios show. Responses for backend
  resources are out of the requirements' scope, and the 401 for an unauthenticated application request that is not an
  action is a design choice.
