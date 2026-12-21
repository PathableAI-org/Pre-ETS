# Tab coordination

Every tab of one tenant in one browser shares that browser's session. Each tab holds the last snapshot of the session
it adopted, hides its protected content while it confirms the session with the server, and ends its view when the
session has ended, with the view PREETS-SESSION-014 sets for how it ended: the expired state or the signed-out
notice. Tabs tell each other of renewals, logouts and ends, and each still confirms with the server before it trusts
what it holds. Terms are in the root [`GLOSSARY.md`](../../../GLOSSARY.md#sessions) and under [Terms](#terms).

Actors: tabs sharing one session, any of which may be suspended and resumed; the cross-tab messages between them, which
arrive in any order and wait while a tab is suspended; the server, which answers each request from the session as it
is at that moment and may not answer at all; the shared clock; and a new sign-in in the same browser.

[session_lifetime](../session_lifetime/README.md) says what makes a session valid over time, and
[session_admission](../session_admission/README.md) which requests a session lets in. This spec says how the tabs of
one session agree on its state.

## Terms

- **Tab**: one open page of a protected resource that takes part in its session's coordination. A **running** tab is
  one that is not suspended; a **sharing** tab is one whose session is the browser's.
- **Snapshot**: what the server tells a tab of its session: its coordination tag, its revision, its deadline and
  warning lead, and the server time of the answer. A tab **holds** the last snapshot it adopted.
- **Revision**: a count the session store keeps for each session, raised by every renewal. Two snapshots of one session
  are ordered by revision alone.
- **Coordination tag**: a value computed one way from a session identifier, which names the session in cross-tab
  messages, stored records and the requests a tab sends, and grants nothing.
- **Confirmation**: a tab's read of its session's state from the server, which never renews it; the claims also call it
  the tab's **read**. A **usable answer** is an answer to it that carries a snapshot of the tab's own session. Where a
  claim speaks of an unresolved logout, the glossary's wider sense applies, in which a renewal also counts as a
  confirmation.
- **Expired state** and **signed-out notice**: the two views of an ended session, as the
  [glossary](../../../GLOSSARY.md#sessions) defines them; PREETS-SESSION-014 sets which one a tab shows for each way its
  session ends, and what the signed-out notice says. Either is an **ended view**.
- **Answer for another session**: an answer that tells a tab that the session it holds is no longer the browser's
  session and that the browser is still signed in. [rules.md](rules.md#another-sessions-coordination-tag) says when an
  activity report gets it, and the [sign-in rules](../sign_in/rules.md#logout) when a logout does.
- **Expiration warning**: the blocking warning a tab opens before its session's deadline. A snapshot's **warning
  period** runs from its deadline less its warning lead up to its deadline.

## Claim map

| ID               | Claim                                                                                                                                                                                                                                                                                                                                                                                              | Shape       | Serves                                                 | Held by  |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------ | -------- |
| SPEC-SESSION-044 | A tab's held revision of its session never decreases, and a tab never adopts a snapshot of a session other than its own                                                                                                                                                                                                                                                                            | Actors      | PREETS-SESSION-010 AC3, AC6, AC7                       | tabs.md  |
| SPEC-SESSION-045 | No running tab ever enters the expired state, or shows the signed-out notice, while its session is still valid at the server, including when its confirmation went unanswered or its logout's outcome is unknown                                                                                                                                                                                   | Actors      | PREETS-SESSION-010 AC7; 012 AC6; 014 AC1               | tabs.md  |
| SPEC-SESSION-046 | A tab shows content it hid again only on a usable answer to a confirmation that started after it hid the content                                                                                                                                                                                                                                                                                   | Actors      | PREETS-SESSION-012 AC1, AC6; 010 AC8                   | tabs.md  |
| SPEC-SESSION-048 | Once the server has ended a session by logout or expiry, every running tab sharing it ends its view of that session while the server is reachable                                                                                                                                                                                                                                                  | Actors      | PREETS-SESSION-010 AC5, AC7; 012 AC1, AC3; 014 AC1     | tabs.md  |
| SPEC-SESSION-049 | An ended view is final for its page: no later message, answer or renewal brings that page back to protected content                                                                                                                                                                                                                                                                                | Actors      | PREETS-SESSION-012 AC2; 009 AC4; 001 AC1; 014 AC5      | tabs.md  |
| SPEC-SESSION-050 | No tab opens the expiration warning except on a usable answer to its own read whose server time falls in the warning period of the snapshot it holds                                                                                                                                                                                                                                               | Actors      | PREETS-SESSION-011 AC2, AC6, AC7                       | tabs.md  |
| SPEC-SESSION-051 | An activity report or logout that carries another session's coordination tag changes no session                                                                                                                                                                                                                                                                                                    | Computation | PREETS-SESSION-010 AC6; 014 AC7                        | rules.md |
| SPEC-SESSION-052 | The coordination tag grants nothing: no request is admitted on a tag alone, and no cross-tab message or stored record holds the session identifier or protected content                                                                                                                                                                                                                            | Computation | PREETS-SESSION-001 AC1; 010 AC6                        | rules.md |
| SPEC-SESSION-054 | Every logout sent from a page that has a page's session carries that session's coordination tag, with or without page scripts                                                                                                                                                                                                                                                                      | Computation | PREETS-SESSION-014 AC7                                 | rules.md |
| SPEC-SESSION-055 | A tab whose session reached its deadline while no unresolved logout of it existed never shows the signed-out notice unless, after that deadline and before the tab ends its view, it sent a logout itself, a logout of its tenant was sent from another tab, or a new session of its tenant was established for the same browser                                                                   | Actors      | PREETS-SESSION-014 AC1, AC2; 012 AC3                   | tabs.md  |
| SPEC-SESSION-059 | A tab never shows the expired state unless either its session reached its deadline while no unresolved logout of it existed, or all of these hold: its session's record was removed or became unrecognized state before the session's deadline, neither a logout nor a new sign-in removed it or made it so, and the tab's first confirmation after that was answered after the session's deadline | Actors      | PREETS-SESSION-012 AC2; 007 AC2; 010 AC5; 014 AC1, AC2 | tabs.md  |

## Retired claims

| Retired          | Replaced by      |
| ---------------- | ---------------- |
| SPEC-SESSION-047 | SPEC-SESSION-059 |

## Limits

- **Sampled and exhaustive.** tabs.md is checked exhaustively by TLC within its bounds, which its header gives with the
  reason for each. The simulation and the witnesses are sampled; one outcome random traces reach too rarely, content
  shown again after hiding, is a named example instead.
- **Bounded response in steps of the clock.** SPEC-SESSION-048 is checked as a bound on ticks of the shared clock, under
  the model's assumption that a running tab handles each message and answer it has before the clock moves on. A tab
  that owes a step forever stops the clock instead of breaking the bound; two witnesses show that some trace moves the
  clock past a logout and past an expiry, not that no trace stops it, and a tab sends at most one confirmation in each
  tick, so asking again cannot stop it. The synchronization bound in seconds is not modeled; browser
  scenarios show it.
- **Rules, not models.** SPEC-SESSION-051, 052 and 054 hold for one request or message at a time; they are properties
  with named examples in rules.md, reviewed and not tool-checked.
- **Assumed, not modeled:** an ended session is never valid again (SPEC-SESSION-011 in
  [session_lifetime](../session_lifetime/README.md)); every renewal raises the session's revision and moves its deadline
  later; a tab's estimate of the shared clock stays within a bounded error, which the model takes as none, and on which
  a tab's ending of a logout's in-progress record before the deadline depends; the later session a new sign-in creates
  stays valid; the tab that renews and logs out is never suspended, so neither is one with its own renewal or logout
  answer pending, while the tab that learns of a logout may be; cross-tab messages between running tabs are delivered,
  in any order, and wait while a tab is suspended.
- **Not modeled:** a tab before its page has loaded its scripts, which can show protected content while another tab logs
  out (the server still refuses its requests); a renewal made by loading a page, which reaches other tabs only once that
  page's scripts run; hiding on resume, which is best effort for a tab that applies a renewal queued while it was
  suspended before its confirmation answers (PREETS-SESSION-010 AC9); the activity communication windows and how tabs
  share them through storage, locks or messages when one of those is missing (PREETS-SESSION-009 AC5); how a tab
  estimates the shared clock; the numeric synchronization bounds; the answer to a logout that reaches the session store
  at or after its logout cutoff when that answer reaches its tab, and the logout-incomplete notice the tab then shows
  (PREETS-SESSION-014 AC6, AC9), which the [sign-in rules](../sign_in/rules.md#logout) set, for the model's late logout
  always loses its answer; that the expiration warning never opens over that notice (PREETS-SESSION-011 AC2); a logout
  made without page scripts, which is never an unresolved logout (014 AC1); a renewal by another tab that resolves an
  unresolved logout, which the glossary counts as a confirmation; what the signed-out notice says (PREETS-SESSION-014
  AC2), and which of the signed-out notice and the signed-out page an answered logout leaves its tab on, which the model
  takes as one ended view and the [sign-in rules](../sign_in/rules.md#logout) set (014 AC6); a session whose record is
  removed or becomes unrecognized state before its deadline, and the exception for a tab that first confirms after that
  deadline (014 AC1); how soon a tab ends its view after a new sign-in replaced its session, which the requirements
  leave undecided; how the modals and notices look, how they move focus, and their accessibility (PREETS-SESSION-011
  AC5, 012 AC5, 014 AC4); that the signed-out notice never starts a sign-in by itself (014 AC5); removing protected text
  and scripts from a page whose view ended (014 AC3), and the back/forward cache (PREETS-SESSION-010 AC8, 012 AC7, 014
  AC8); behavior without JavaScript, where admission and the session's deadline still refuse every protected request;
  what a tab presents while the server stays unreachable beyond hiding its content and trying again, which the
  requirements leave undecided; and which requests renew, which [session_lifetime](../session_lifetime/README.md) and
  PREETS-SESSION-009 say.
- **Not covered:** that every sharing tab reflects a renewal made elsewhere, and opens or closes the warning, within
  the synchronization bound (PREETS-SESSION-010 AC7, 011 AC2, AC3, AC6); that a resumed tab past its deadline hides its
  content at once outside the AC9 exception, and that a tab shows its content again once the server confirms the
  session (PREETS-SESSION-010 AC8, 012 AC6); that a new tab joins the existing session (PREETS-SESSION-010 AC1, AC2);
  that the expiration modal matches the recovery content (PREETS-SESSION-012 AC4); and that Continue reaches the server
  at once (PREETS-SESSION-009 AC6). These are timing and presentation duties that browser scenarios show; the claims
  here say what tabs never do, not how soon they act, apart from SPEC-SESSION-048.
