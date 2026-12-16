---
id: PREETS-SESSION-011
classifications:
  - Functional
dependencies:
  - PREETS-SESSION-010
---

# Configurable shared pre-expiration warning

## Description

Every open session-sharing tab must show a blocking warning modal, with an explicit action to continue the session,
when the session's deadline is the session's warning lead away, if the pre-expiration warning is enabled. The warning
lead of a tenant whose tenant configuration omits it must be the default warning lead if the effective idle timeout is
greater than the default warning lead. The warning lead expresses whole minutes before the deadline. The
pre-expiration warning must be considered disabled if any of the following is true:

- the tenant configuration sets the warning lead to `0`, at any idle timeout;
- all of the following:
  - the tenant configuration omits the warning lead;
  - the effective idle timeout is not greater than the default warning lead.

Otherwise the pre-expiration warning is enabled. A nonzero warning lead must be a positive integer less than the
effective tenant idle timeout. The warning must open in every running sharing tab within the synchronization bound
PREETS-SESSION-010 defines, measured from the moment the deadline is the warning lead away. A successful Continue must
dismiss the warning in every other running sharing tab within that bound, measured from the renewal response.

- The default warning lead must be 5 minutes.

## Rationale

A person reading without interacting needs an opportunity to keep working.

A session adopts a changed warning lead when it is next renewed, not when the tenant configuration changes. Tenant
configuration changes rarely, so the temporary difference between sessions is accepted. The default warning is
disabled at the minimum idle timeout by the same rule that bounds an explicit warning lead: the default warning lead
is not less than that idle timeout.

## Sources

- Source: Maintainer-supplied discovery summary (2026-10-05), “Pre-expiration warning.”
- Source clarification: Maintainer direction on 2026-10-05 authorizes accessible blocking warning behavior, addressing the [Copilot review comment](https://github.com/PathableAI-org/Pre-ETS/pull/112#discussion_r4184264296).
- Decision: Maintainer direction on 2026-10-12 defaults the warning threshold to five minutes before idle
  expiration and disables the warning by default when the effective idle timeout is five minutes.

- Decision: Maintainer direction on 2026-10-12 applies the tenant configuration in effect when the server
  refreshes the authoritative session timer. Existing sessions adopt timeout and warning changes gradually
  as their timers are refreshed, rather than retaining an authentication-time policy snapshot. The maintainer
  accepts temporary differences because tenant configuration changes rarely.

- Decision: Maintainer direction on 2026-10-12 selects `0` as an explicit warning-disable value at any
  permitted idle timeout. Disabling the warning leaves session expiration and expired-session protection
  unchanged.

- Decision: Maintainer direction on 2026-10-12 confirms nonzero warning values are positive integers
  expressing minutes before expiration and must be less than the effective tenant idle timeout. Invalid
  values cause rejection of the tenant configuration as invalid, following PREETS-TENANT-004’s existing
  schema-invalid selected-file policy, rather than default substitution.

- Decision: Maintainer direction on 2026-11-09 resolves B5 for warnings. The warning opens in every running
  sharing tab within 2 seconds of its threshold, and a successful Continue dismisses it in other tabs within
  2 seconds of the renewal response. Resumed tabs apply the same local-check-then-confirm rule as expiration.
  See the [session delivery plan](../context/session-management.md#b5-browser-timing-and-resume-decision-2026-11-09).

- Decision: Maintainer direction on 2026-11-17 ([#497](https://github.com/PathableAI-org/Pre-ETS/issues/497),
  confirmed during review of [#511](https://github.com/PathableAI-org/Pre-ETS/pull/511)) removes the requirement for
  screen-reader and other assistive-technology observations because no screen-reader testing capability is
  available, and restates the assistive-technology criteria as programmatic contracts: what the markup must
  expose, verified through the accessibility tree, rather than an observed announcement. Keyboard, pointer,
  and accessibility-tree evidence remains required. It changes AC5.
- Decision: Maintainer direction on 2026-12-12, answering the open questions of [#702](https://github.com/PathableAI-org/Pre-ETS/pull/702),
  confirms that the default warning is disabled at the minimum idle timeout because the default warning lead is not
  less than that effective idle timeout, the same rule that bounds a nonzero explicit warning lead. The same direction
  sets AC7's resume rule for the warning as the 2026-11-09 local-check-then-confirm rule applies it: a tab resumed
  before its locally known deadline confirms with the server before it shows the warning, and shows it only if the
  confirmed deadline is the warning lead away or less.

## Acceptance criteria

1. The warning lead expresses minutes before the deadline. An explicit `0` disables the warning at
   any permitted idle timeout. A nonzero explicit warning lead that is not a positive integer strictly less than the
   effective tenant idle timeout makes the server reject the tenant configuration as invalid under
   PREETS-TENANT-004, without substituting the default. When the warning lead is omitted, an effective idle timeout
   greater than the default warning lead yields a warning the default warning lead before the deadline; an effective
   idle timeout not greater than the default warning lead yields no warning. Disabled warnings do not disable
   authoritative expiration.
2. When the warning is enabled, all open tabs sharing the session display the blocking warning when the deadline is
   the warning lead away. A renewal adopts the tenant’s effective warning lead at that time; sharing tabs use the
   warning lead and deadline associated with that renewal. Configuration changes need not affect all sessions
   simultaneously.
3. Activating Continue or Keep working before expiration constitutes qualifying activity, renews the authoritative deadline, and dismisses warnings across the other tabs.
4. A continuation reaching the server at or after expiration does not restore the expired session.
5. The warning is exposed programmatically so that assistive technology can announce and present it: when it opens, it is exposed as a modal dialog whose accessible name identifies it and whose accessible description carries its explanation, Continue is exposed as a button with an accessible name, and focus moves into the warning; keyboard users can activate Continue with visible focus. While the warning is blocking, focus and interaction cannot reach background application content. After successful continuation, focus returns to an appropriate application control.
6. When the warning is enabled, it opens in every running sharing tab within the synchronization bound of the moment
   the deadline is the warning lead away, and a successful Continue dismisses it in every other sharing tab within
   the synchronization bound of the renewal response.
7. When the warning is enabled and the server is reachable, a tab that resumes before its locally known deadline
   confirms the session with the server before it shows the warning. Within the synchronization bound of resuming, it shows the warning if the confirmed deadline is the warning
   lead away or less, shows no warning if the confirmed deadline is further away, and enters the expired state if the
   session ended. A tab resumed past its locally known deadline follows PREETS-SESSION-010 AC8 and AC9.

## Open questions

Behavior of the warning in a tab while the server is unreachable is undecided; the 2026-12-12 decision assigns it to
a future session requirement, not yet written (see PREETS-SESSION-010). Whether a warning already open when a tab was
suspended stays shown until the server answers on resume is undecided.

## Verification Plan

Configuration-boundary and application/browser evidence establish the omitted-warning default across
allowed idle intervals, including a warning the default warning lead before the deadline under the default idle
timeout (at 25 minutes of inactivity with the current values) and no pre-expiration warning at an idle timeout not
greater than the default warning lead. Explicit `0` must suppress warnings at any permitted idle
interval while retaining authoritative expiration, protected-content concealment, and explicit recovery.
Verify that default-disabled warnings also retain normal expiration. Configuration evidence must establish the whole-minute warning-lead domain, including positive integers below
the effective timeout, and rejection of negative, fractional, nonnumeric, and equal-to-or-greater-than-timeout
values. Actual tenant-consuming application requests must demonstrate schema-invalid tenant rejection under
PREETS-TENANT-004, with no default substitution or fallback. Enabled warnings must occur the warning lead before
the deadline. Browser Gherkin uses controllable time to establish focus movement into the warning, visible focus, keyboard continuation, blocked keyboard and pointer interaction with background content, appropriate focus restoration, cross-tab opening and dismissal within the synchronization bound, resumed-tab warning behavior (confirmation before any warning, including a tab whose session was renewed elsewhere), and authoritative renewal. Browser evidence reads the rendered accessibility tree to establish AC5's programmatic exposure: a modal dialog whose accessible name identifies it and whose accessible description carries its explanation, and Continue as a button with an accessible name. Screen-reader and other assistive-technology observations are not required, by the 2026-11-17 maintainer decision above; the accessibility tree does not establish what a particular screen reader announces, and the contract does not claim it. Integrated boundary checks cover late continuation races. Application and multi-tab evidence must establish
adoption of a changed warning lead on a renewal, including transitions into
or out of disabled warnings through explicit `0` and the default for an idle timeout not greater than the default warning lead. Independent sessions may retain
different settings until their respective renewals, as explicitly accepted by the maintainer.

Evidence assumptions follow the shared session context. Unresolved verification conditions follow the Open questions above.

## Shared context

The [session scope, sources, and verification context](../context/session-management.md) qualify this contract.
