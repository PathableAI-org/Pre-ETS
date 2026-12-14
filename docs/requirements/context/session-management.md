# Authentication and session management

The session requirements derive from the maintainer-supplied **Session and Authentication Requirements — Discovery
Summary**, provided on 2026-10-05. Each requirement names its relevant source section.
Open policy and design questions remain delivery gates.

## Scope and source limitations

The scope covers protected application access, tenant OIDC authentication, transient sessions, idle timeout,
and browser protection. The status and form of the backend's response to a request on behalf of an ended session,
absolute maximum session lifetime, CI scheduling, and implementation mechanisms remain outside these requirements. Redis, browser messaging APIs,
framework files, component reuse, and local Keycloak are context rather than required technologies.
Maintainer direction on 2026-10-12 assigns heartbeat endpoint behavior and disabling input on connection loss
to a separate requirement; no ID or reviewed text was supplied here. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md)
covers heartbeat connectivity and disabled inputs for data-input forms. Maintainer direction on 2026-12-12 assigns
session behavior while the server is unreachable, an offline browser-expiration policy and disabling input outside
those forms to a future session requirement, not yet written; that behavior is undecided. These contracts retain
server-authoritative expiration without defining that connection-loss workflow.

The handoff mentions **Project Reference Links.txt**, but supplies neither its contents nor an accessible
location; it has not been reviewed. Existing tenant-resolution requirements are retained and linked below; no historical specifications are migrated.

## Related requirements

Request tenant resolution follows [PREETS-TENANT-003](../tenant/PREETS-TENANT-003.md), configuration
retrieval follows [PREETS-TENANT-004](../tenant/PREETS-TENANT-004.md), and invalid host-based tenants
retain [PREETS-TENANT-005](../tenant/PREETS-TENANT-005.md)’s HTTP 404 outcome. The session-binding HTTP 403 applies
to a resolved request tenant differing from the authenticated session tenant, not an invalid tenant host.
OIDC configuration follows [PREETS-SECURITY-001](../security/PREETS-SECURITY-001.md): tenant files contain
non-secret integration settings and lookup keys only; credentials resolve separately on the server.
Routes under the test seam path prefix remain subject to [PREETS-INFRA-001](../infrastructure/PREETS-INFRA-001.md);
the tenant diagnostic route's requirement, PREETS-TENANT-006, was retired on 2026-12-08. Maintainer direction on
2026-10-12 exempts every route under the test seam path prefix from authentication and confirms that the diagnostic
route does not create an application session, as recorded in [PREETS-SESSION-001](../session/PREETS-SESSION-001.md). The separate tenant, configuration-safety, and production-ingress obligations remain intact.

## Fresh authentication decision (2026-10-17)

Maintainer direction requires a fresh provider authentication event whenever login is needed without a
valid application session, including first-time visits, automatic entry, and explicit recovery. A valid
session is still reused. Freshness does not depend on recognizing an expired session after its record is
removed; no retention mechanism is required solely to select that policy. Server Action HTTP 401/recovery
and running-tab modal behavior remain unchanged. Protocol semantics, clock tolerance, provider/broker
support, and failure handling remain B6 work. This refinement supersedes
historical recognition-gate prose below for freshness selection only.

### B6 protocol baseline (2026-10-17)

The maintainer selected the OIDC protocol baseline on 2026-10-17: every login without a valid
application session requests `max_age=0`; the callback validates the signed ID token and its `auth_time`
as evidence of a fresh authentication event before creating an authenticated application session. Missing
or stale freshness evidence is rejected. A redirect, a new session ID, or `prompt=login` alone is not proof.
The comparison with the authentication transaction and allowed clock tolerance remain to be specified;
provider/broker support and unsupported-provider handling remain open. This selection sets no tolerance value or
provider compatibility. Protocol source:
[OIDC Core authorization request](https://openid.net/specs/openid-connect-core-1_0.html#AuthRequest) and
[ID token validation](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation).

### Provider-neutral compatibility evidence (2026-10-17)

The maintainer requires provider-neutral, standards-based OIDC integration driven by tenant configuration,
without designing application behavior around a particular vendor. Microsoft identity integration is a
first-class compatibility test scenario. The existing repository Docker Compose Keycloak service and tracked
realm are the current development/test environment; no additional identity stack is introduced.

Run the same initiation, callback validation, `max_age=0` / signed-ID-token `auth_time` freshness, existing-SSO,
missing/stale evidence, failure/cancellation, tenant-isolation, and session-establishment expectations against
each supported integration. Provider-specific setup belongs in configuration and test fixtures rather than
provider-specific application policy. Passing local Keycloak scenarios does not establish Microsoft behavior
or universal OIDC-provider compatibility. Microsoft scenarios remain explicitly outstanding until executed
against a real Microsoft integration; no Microsoft environment access or successful execution is claimed.
The exact Microsoft product/tenant and any direct-versus-broker topology are not yet established. Relevant
broker chains require their own freshness evidence before compatibility is claimed. Clock tolerance and
unsupported-provider handling remain open B6 decisions.

On 2026-11-16 the maintainer accepted the outstanding Microsoft scenarios as a limitation
([#444](https://github.com/PathableAI-org/Pre-ETS/issues/444)). Compatibility evidence stays provider-neutral,
against the local Keycloak environment, until a real client is available for discovery of the Microsoft product,
tenant, and any broker topology. Microsoft compatibility remains unverified and unclaimed.

Source: maintainer direction on 2026-10-17. Repository inspection confirmed the Keycloak service in
[compose.yaml](../../../compose.yaml) and its tracked realm in
[docker/keycloak/pre-ets-realm.json](../../../docker/keycloak/pre-ets-realm.json); containers were not started or assessed.

### B6 freshness comparison and provider handling (2026-11-09)

The maintainer selected the remaining B6 freshness policy on 2026-11-09:

- **Comparison:** the callback confirms freshness only when the validated ID token's `auth_time` is no earlier
  than the start of the login transaction the callback consumes, less the clock tolerance, and no later than the
  callback's current time plus the clock tolerance. Freshness evidence is bound to that login attempt; a window
  measured only back from callback time is insufficient.
- **Clock tolerance:** one fixed application-wide tolerance of 30 seconds applies to both bounds. No tenant- or
  provider-specific tolerance is adopted.
- **Missing or stale evidence:** an ID token without `auth_time`, or with `auth_time` outside those bounds, is an
  expected authentication denial, like cancellation or a provider error. The transaction is consumed, no
  application session is established, protected access stays unavailable, and Login may be attempted again.
  Provider or network unavailability remains distinct from this denial.
- **Unsupported providers:** a provider or broker that ignores `max_age=0`, omits `auth_time`, or returns stale
  `auth_time` is unsupported, and the application fails closed for that tenant. No per-tenant opt-out,
  `prompt=login` fallback, or discovery-metadata check substitutes for runtime freshness evidence. Operator
  diagnostics distinguish missing from stale evidence without exposing tokens or claims.
- **Broker chains:** the application evaluates the `auth_time` issued by the tenant's configured issuer. Requiring
  fresh upstream authentication through a broker is deployment configuration; a broker chain is compatible only
  after its own freshness evidence.

This resolves B6. It selects no implementation structure.
Microsoft scenarios remain outstanding: whether a Microsoft integration emits `auth_time` and honors `max_age=0` is
unverified, and an integration that does not is unsupported under this policy until configuration or evidence
establishes otherwise.

## B5 browser timing and resume decision (2026-11-09)

The maintainer selected the B5 browser communication, synchronization, and resume policy on 2026-11-09:

- **Activity communication delay (SESSION-009):** deliberate page fetches and form submissions reach the server
  with their own request. In-page qualifying interaction (control activation, typing, keyboard/touch interaction,
  user-driven focus changes) is communicated in 60-second windows measured from the session's most recent in-page
  activity communication, whichever tab sent it. Interaction occurring when no such communication was sent in the
  previous 60 seconds is sent immediately and opens a new window. Interaction within an open window is coalesced
  and sent once when that window ends, so no interaction waits more than 60 seconds. Interaction when the shared
  authoritative deadline is less than 60 seconds away is sent immediately. Continue and logout are deliberate
  actions communicated immediately, never coalesced. Because the server renews on receipt, the authoritative idle
  period may begin up to 60 seconds after the user's actual last interaction.
- **Synchronization latency (SESSION-010/011/012):** while sharing tabs are running and the server is reachable,
  every other sharing tab reflects these events within 2 seconds: a renewed authoritative deadline (measured from
  the renewal response), logout (measured from the server ending the session), authoritative expiration (measured
  from the deadline), warning opening at its threshold, and warning dismissal after a successful Continue. Logout
  and expiration conceal protected content within that bound.
- **No early expiration:** a running tab must not present the expired state while the server session remains
  valid. A tab reaching a locally known deadline confirms with the server before expiring, so activity renewed in another
  tab keeps it usable (SESSION-010 AC3). It may temporarily conceal protected content while it confirms; that concealment
  is not the expired state, and content is restored if the session is still valid (clarified by the maintainer on
  2026-11-16, [#444](https://github.com/PathableAI-org/Pre-ETS/issues/444) decision 3).
- **Suspended and resumed tabs:** resume means the tab becomes visible, is unfrozen, or is restored from the
  back/forward cache. On resume, a tab whose locally known deadline has passed temporarily conceals protected
  content immediately, before further interaction, and confirms the session with the server. Temporary resume
  concealment is not the expired state: if the server confirms the session is still valid (for example, renewed in
  another tab while this tab was suspended), the tab adopts the current deadline and restores its content; if the
  session ended, the tab enters the expired state. A tab whose locally known deadline has not passed confirms with
  the server and conceals within the 2-second bound if the session expired or was logged out while suspended;
  protected content may remain visible during that confirmation. Interaction after resume cannot revive an ended
  session (SESSION-009 AC4). The warning follows the same local-check-then-confirm rule. Back/forward-cache
  restoration is browser history navigation: it keeps concealment during confirmation, but when no valid session
  remains it follows PREETS-SESSION-004's fresh-entry policy (tenant OIDC) rather than showing the expiration
  modal, as PREETS-SESSION-012 AC2 requires. The expired state on resume applies to visibility and unfreeze.
  Concealment at once on resume became best effort for one case on 2026-11-17; see the amendment below.

Server authority and session/tenant/browser-context isolation remain required. This resolves B5. It selects no
implementation structure or browser mechanism. Limitations: pixels
painted by the browser or operating system before page scripts run on resume (for example, a wake snapshot) are
outside application control. Behavior when the server is unreachable at a local deadline or on resume was assigned
to a separate heartbeat/connection-loss requirement; maintainer direction on 2026-12-12 makes that a future session
requirement, not yet written, and the behavior is undecided.

**Amendment (2026-11-17, [#499](https://github.com/PathableAI-org/Pre-ETS/issues/499), limited in [#513](https://github.com/PathableAI-org/Pre-ETS/pull/513)):** the maintainer made concealment at once
on resume best effort for one case. A tab the browser froze while hidden can apply cross-tab renewal messages queued
while it was suspended and show protected content before its confirmation with the server answers. For a tab resumed
past its locally known deadline that does so, concealment at once is best effort and a recorded limitation; every
other tab resumed past its locally known deadline still conceals at once. Every such tab still confirms with the
server. A tab covered by this exception that did not conceal at once enters the expired state within 2 seconds of
resuming if the session has ended; this bound does not relieve any other tab of concealing at once. The guarantee is server authority: a resumed tab whose session has ended obtains no new protected
information, because the server refuses it (PREETS-SESSION-008 AC4). The rest of this decision is unchanged.

## Historical implementation context

The following comparisons use implementation notes at the accepted session requirements revision
`6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e` (PR #114). They explain the historical differences that motivated delivery;
they do not describe current implementation or establish executed evidence. The contracts remain authoritative:

- [Session state — Loading session state](https://github.com/PathableAI-org/Pre-ETS/blob/6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e/docs/session-state.md#loading-session-state) treats a tenant mismatch
  as an empty session; PREETS-SESSION-005 instead forbids authenticated cross-tenant access.
- [Session state — Idle clearance and recovery paths](https://github.com/PathableAI-org/Pre-ETS/blob/6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e/docs/session-state.md#idle-clearance-and-recovery-paths)
  starts generic OIDC on fresh document entry after inactivity; PREETS-SESSION-007 requires an explicit
  session-expired page before reauthentication in its originally accepted form. The later 2026-10-12
  working refinement replaces this with HTTP 401 and dedicated recovery content for expired or missing-record
  Server Actions, and direct tenant OIDC on fresh entry without a valid session.
- [Authentication — Login again after inactivity](https://github.com/PathableAI-org/Pre-ETS/blob/6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e/docs/authentication.md#login-again-after-inactivity)
  permits existing IdP SSO without a fresh challenge; PREETS-SESSION-013 requires fresh authentication.
  Maintainer clarification on 2026-10-12 explicitly applies that obligation to automatic fresh entry after
  expiration as well as explicit recovery. Recognition after old-record removal and protocol/provider
  semantics remain B6 decisions; automatic entry is not a freshness exemption.
- [Multi-tenancy — Idle timeout policy](https://github.com/PathableAI-org/Pre-ETS/blob/6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e/docs/multi-tenancy.md#idle-timeout-policy) records a default and policy
  snapshot at authentication. The 2026-10-12 working refinements select a 30-minute omitted timeout,
  a default warning five minutes before expiration (disabled by default at a five-minute timeout), and
  gradual adoption of current timeout/warning configuration on server timer refresh. These refinements
  supersede the snapshot policy; temporary differences between sessions are accepted.
- [Session state](https://github.com/PathableAI-org/Pre-ETS/blob/6058d1010dfc7a6f6800ac3d30cd6b6b1c61485e/docs/session-state.md) describes an existing absolute lifetime. These contracts do not adopt
  that lifetime as a product requirement or require removal of absolute-lifetime enforcement.

## Verification context

Application evidence must establish real OIDC redirects, callbacks, session creation, tenant binding, and recovery. Controlled authentication seams may support other outcomes only with independently established authentication behavior and documented assumptions. Fabricated store records do not establish login. Browser observations are needed for user experience; finite application observations do not establish every environment. Detailed former engineering strategies remain in the pre-migration Git history.
