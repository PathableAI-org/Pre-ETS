---
id: PREETS-SESSION-010
classifications:
  - Functional
---

# Shared session, idle state, and logout across tabs

## Description

An application tab must share one application session and its idle state with every other application tab for the
same resolved tenant within the same browser context. A newly opened tab must join the existing session if one exists.
Qualifying activity in any tab must renew the session and synchronize relevant timeout state across every tab sharing
it. A logout in any tab whose page's session is that session must log out every tab sharing it if it ends that session;
PREETS-SESSION-014 AC7 sets which logouts end a session. A logout that ends nothing must make no other tab end its
view, except where PREETS-SESSION-014 AC1 sets otherwise. Every running tab sharing a session must reflect
each of the following within the synchronization bound, if the server is reachable:

- a renewal made in another tab;
- a logout made in another tab;
- the session's expiration.

A tab must confirm the session with the server when it resumes.

- The synchronization bound must be 2 seconds.

A tab resumes when it becomes visible, is unfrozen, or is restored from the back/forward cache.

Connection-loss behavior is outside this contract.

## Rationale

Reading a roster in one tab must remain compatible with working in a participant tab.

## Acceptance criteria

1. All concurrent application tabs for the same resolved tenant in the same browser context use the same application session and common idle state.
2. Opening a new application tab when a session already exists joins that session rather than establishing an independent session.
3. Qualifying activity in one tab renews authoritative expiration and prevents another inactive tab from independently expiring the still-active session.
4. Warning and expired states propagate across tabs as required by PREETS-SESSION-011 and PREETS-SESSION-012.
5. Logging out in any tab whose page's session is the shared session ends authenticated access for the shared session and logs out every tab sharing it; no other tab continues protected use under the logged-out session. A logout that ends nothing, as PREETS-SESSION-014 AC7 sets, makes no other tab end its view, except where PREETS-SESSION-014 AC1 sets otherwise.
6. Activity, continuation, warnings, expiration, and logout affect only the associated session. They do not renew, warn, expire, or log out a different session, including sessions for another resolved tenant or in another browser context.
7. While sharing tabs run and the server is reachable, every other sharing tab reflects each of the following within
   the synchronization bound:
   - a renewed deadline, measured from the renewal response;
   - logout, measured from the server ending the session, with protected content concealed;
   - expiration, measured from the deadline, with protected content concealed.

   No tab presents expiration while the server session remains valid.

8. On resume, a tab past its locally known deadline conceals protected content at once, except as AC9 allows, and
   confirms the session with the server; it restores its content if the session was renewed in another tab and ends
   its view, as PREETS-SESSION-014 sets, only if the session ended. A resumed tab whose locally known deadline has not passed confirms the session with the server
   and conceals protected content within the synchronization bound if the session ended while it was suspended.
   A back/forward-cache restoration with no valid session follows PREETS-SESSION-004's fresh-entry policy instead of
   ending its view, under this criterion and AC9, as PREETS-SESSION-014 AC8 sets.
   Pixels the browser or operating system painted before page scripts run on resume are outside this criterion.
9. A tab resumed past its locally known deadline that, before its confirmation with the server answers, applies
   cross-tab renewal messages queued while it was suspended need not conceal protected content at once; concealing
   it then is best effort. If the session has ended, such a tab that did not conceal at once ends its view, as
   PREETS-SESSION-014 sets, within the synchronization bound of resuming, and it obtains no new protected information, because the server
   refuses it (PREETS-SESSION-008 AC4; AC5 for logout). Every other tab resumed past its locally known deadline
   conceals protected content at once, as AC8 sets.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

## Verification Plan

Multi-tab browser/BDD and application HTTP evidence must establish a common session and idle state, new-tab joining, cross-tab activity renewal, synchronized warning/expiration, and logout denial across all sharing tabs, and that a logout that ends nothing, as PREETS-SESSION-014 AC7 sets, makes no other sharing tab end its view outside PREETS-SESSION-014 AC1. Separate tenant and browser-context evidence must establish isolation for activity, continuation, warning, expiration, and logout. Adapter evidence alone does not establish browser synchronization. With controllable time, browser evidence must establish the synchronization bound for renewed deadlines, logout and expiration, that no tab presents expiration while the server session remains valid, that an inactive tab past its former deadline stays usable after renewal in another tab, and resume behavior for tabs suspended across renewal, logout, and expiration. A tab resumed past its locally known deadline must still be shown to conceal at once, except a tab that, before its server confirmation answers, applies cross-tab renewal messages queued while it was suspended: for that tab, concealment before confirmation is best effort under AC9, not a required observation, and evidence must instead establish that it confirms with the server and that, when the session has ended, it ends its view as PREETS-SESSION-014 sets within the synchronization bound of resuming and obtains no new protected information. Suspension simulated by withholding cross-tab messages cannot produce that queued-message case and does not show how a browser delivers messages queued while a tab was frozen; it needs browser evidence in which a tab of the same browser is frozen through its real lifecycle, and how to produce it reliably is an unresolved verification question. Pixels painted before page scripts run on resume are a recorded limitation.

Application evidence must establish real OIDC redirects, callbacks, session creation, tenant binding, and recovery.
Controlled authentication seams may support other outcomes only with independently established authentication behavior
and documented assumptions. Fabricated store records do not establish login. Browser observations are needed for user
experience; finite application observations do not establish every environment.

Compatibility evidence is provider-neutral, against the repository's Compose Keycloak service and its tracked realm,
which are the current development and test environment. Passing local Keycloak scenarios does not establish Microsoft
behavior or universal OIDC-provider compatibility. Microsoft compatibility is not claimed without a real Microsoft
execution; this limitation is accepted by maintainer decision until a real client is available for discovery of the
Microsoft product, tenant and any broker topology. A broker chain needs its own freshness evidence before compatibility
is claimed.
