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
it. A logout in any tab must log out every tab sharing that session. Every running tab sharing a session must reflect
each of the following within the synchronization bound, if the server is reachable:

- a renewal made in another tab;
- a logout made in another tab;
- the session's expiration.

A tab must confirm the session with the server when it resumes.

- The synchronization bound must be 2 seconds.

A tab resumes when it becomes visible, is unfrozen, or is restored from the back/forward cache, as the
[session delivery plan](../../delivery/session-management.md#b5-browser-timing-and-resume-decision-2026-11-09)
records for the 2026-11-09 decision.

## Rationale

Reading a roster in one tab must remain compatible with working in a participant tab.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Multi-tab behavior.”
- Source clarification: Maintainer review direction on 2026-10-05 requires all tabs to share the session, new tabs to join an existing session, and logout to apply across tabs. Session requirements depend on resolved tenant identity rather than the resolution mechanism.
- Source clarification: Maintainer direction on 2026-10-05 authorizes isolation between sessions and resolved tenants, addressing the [Copilot review comment](https://github.com/PathableAI-org/Pre-ETS/pull/112#discussion_r4184264108).
- Decision: Maintainer direction on 2026-11-09 resolves B5 synchronization and resume. While sharing tabs run and the server is reachable, other tabs reflect a renewed deadline, logout, and expiration within 2 seconds; no tab presents expiration while the server session remains valid. On resume, a tab past its locally known deadline temporarily conceals protected content at once and confirms with the server, restoring content if the session was renewed elsewhere and entering the expired state only if it ended; otherwise it confirms with the server and conceals within 2 seconds if the session ended while suspended. See the [session delivery plan](../../delivery/session-management.md#b5-browser-timing-and-resume-decision-2026-11-09).
- Decision: Maintainer direction on 2026-11-17, during delivery of [#499](https://github.com/PathableAI-org/Pre-ETS/issues/499), amends the B5 resume rule above: "it is acceptable for this to not be a hard requirement. We can make a best effort to hide private data, but if a sleeping tab gets missed it won't be able to fetch any new information with an expired session". The maintainer's answers on 2026-11-17 to the review questions of [#513](https://github.com/PathableAI-org/Pre-ETS/pull/513) limit and bound that exception. A verification run for #499 reported, with real browser suspension, that a tab frozen while hidden can apply cross-tab renewal messages queued while it was suspended and show protected content before its confirmation with the server answers. For a tab resumed past its locally known deadline that applies such queued renewal messages before its confirmation answers, concealing protected content at once is best effort and a recorded limitation. Every other tab resumed past its locally known deadline still conceals protected content at once. A tab covered by this exception that did not conceal at once enters the expired state within 2 seconds of resuming if the session has ended; this bound does not relieve any other tab of concealing at once. The guarantee is server authority: a resumed tab whose session has ended cannot obtain new protected information, because the server refuses it (PREETS-SESSION-008 AC4; AC5 below for logout). The rest of the resume rule is unchanged: the tab confirms with the server, keeps or restores its content if the session was renewed, and enters the expired state if it ended.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#702](https://github.com/PathableAI-org/Pre-ETS/pull/702),
  decides that a future session requirement, written once the maintainer sets its policy, owns the behavior of a tab
  while the server is unreachable (the warning, expiration at a local deadline or on resume, and concealment of
  protected content), an offline browser-expiration policy, and disabling input outside server-dependent data-input
  forms when the connection drops. PREETS-ONSITE-009 holds only heartbeat monitoring and input disabling on
  server-dependent data-input forms.

## Acceptance criteria

1. All concurrent application tabs for the same resolved tenant in the same browser context use the same application session and common idle state.
2. Opening a new application tab when a session already exists joins that session rather than establishing an independent session.
3. Qualifying activity in one tab renews authoritative expiration and prevents another inactive tab from independently expiring the still-active session.
4. Warning and expired states propagate across tabs as required by PREETS-SESSION-011 and PREETS-SESSION-012.
5. Logging out in any tab ends authenticated access for the shared session and logs out every tab sharing it; no other tab continues protected use under the logged-out session.
6. Activity, continuation, warnings, expiration, and logout affect only the associated session. They do not renew, warn, expire, or log out a different session, including sessions for another resolved tenant or in another browser context.
7. While sharing tabs run and the server is reachable, every other sharing tab reflects each of the following within
   the synchronization bound:
   - a renewed deadline, measured from the renewal response;
   - logout, measured from the server ending the session, with protected content concealed;
   - expiration, measured from the deadline, with protected content concealed.

   No tab presents expiration while the server session remains valid.

8. On resume, a tab past its locally known deadline conceals protected content at once, except as AC9 allows, and
   confirms the session with the server; it restores its content if the session was renewed in another tab and enters the expired state only if
   the session ended. A resumed tab whose locally known deadline has not passed confirms the session with the server
   and conceals protected content within the synchronization bound if the session ended while it was suspended.
   A back/forward-cache restoration with no valid session follows PREETS-SESSION-004's fresh-entry policy instead of
   entering the expired state, under this criterion and AC9.
9. A tab resumed past its locally known deadline that, before its confirmation with the server answers, applies
   cross-tab renewal messages queued while it was suspended need not conceal protected content at once; concealing
   it then is best effort. If the session has ended, such a tab that did not conceal at once enters the expired state
   within the synchronization bound of resuming, and it obtains no new protected information, because the server
   refuses it (PREETS-SESSION-008 AC4; AC5 for logout). Every other tab resumed past its locally known deadline
   conceals protected content at once, as AC8 sets.

## Open questions

Behavior when the server is unreachable at a local deadline or on resume, including the warning, expiration and
concealment in a tab, is undecided. The 2026-11-09 decision assigned it to a separate heartbeat/connection-loss
requirement, and the 2026-12-12 decision makes that a future session requirement, not yet written.

## Verification Plan

Multi-tab browser/BDD and application HTTP evidence must establish a common session and idle state, new-tab joining, cross-tab activity renewal, synchronized warning/expiration, and logout denial across all sharing tabs. Separate tenant and browser-context evidence must establish isolation for activity, continuation, warning, expiration, and logout. Adapter evidence alone does not establish browser synchronization. With controllable time, browser evidence must establish the synchronization bound for renewed deadlines, logout and expiration, that no tab presents expiration while the server session remains valid, that an inactive tab past its former deadline stays usable after renewal in another tab, and resume behavior for tabs suspended across renewal, logout, and expiration. A tab resumed past its locally known deadline must still be shown to conceal at once, except a tab that, before its server confirmation answers, applies cross-tab renewal messages queued while it was suspended: for that tab, concealment before confirmation is best effort under the 2026-11-17 decision, not a required observation, and evidence must instead establish that it confirms with the server and that, when the session has ended, it enters the expired state within the synchronization bound of resuming and obtains no new protected information. Suspension simulated by withholding cross-tab messages cannot produce that queued-message case and does not show how a browser delivers messages queued while a tab was frozen; it needs browser evidence in which a tab of the same browser is frozen through its real lifecycle, and how to produce it reliably is an unresolved verification question.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
