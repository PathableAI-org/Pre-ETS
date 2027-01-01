---
id: PREETS-SESSION-011
classifications:
  - Functional
dependencies:
  - PREETS-SESSION-010
  - PREETS-SESSION-014
---

# Configurable shared pre-expiration warning

## Description

Every open session-sharing tab, except a tab showing PREETS-SESSION-014's logout-incomplete notice, must show a blocking warning modal, with an explicit action to continue the session,
when the session's deadline is the session's warning lead away, if the pre-expiration warning is enabled. The warning
lead of a tenant whose tenant configuration omits it must be the default warning lead if the effective idle timeout is
greater than the default warning lead. The warning lead expresses whole minutes before the deadline. The
pre-expiration warning must be considered disabled if any of the following is true:

- the tenant configuration sets the warning lead to `0`, at any idle timeout;
- all of the following:
  - the tenant configuration omits the warning lead;
  - the effective idle timeout is not greater than the default warning lead.

Otherwise the pre-expiration warning is enabled. A nonzero warning lead must be a positive integer less than the
effective tenant idle timeout. The warning must open in every running sharing tab, except a tab showing PREETS-SESSION-014's logout-incomplete
notice, within the synchronization bound
PREETS-SESSION-010 defines, measured from the moment the deadline is the warning lead away. A successful Continue must
dismiss the warning in every other running sharing tab within that bound, measured from the renewal response.

- The default warning lead must be 5 minutes.

Connection-loss behavior is outside this contract.

## Rationale

A person reading without interacting needs an opportunity to keep working.

A session adopts a changed warning lead when it is next renewed, not when the tenant configuration changes. Tenant
configuration changes rarely, so the temporary difference between sessions is accepted. The default warning is
disabled at the minimum idle timeout by the same rule that bounds an explicit warning lead: the default warning lead
is not less than that idle timeout.

## Acceptance criteria

1. The warning lead expresses minutes before the deadline. An explicit `0` disables the warning at
   any permitted idle timeout. A nonzero explicit warning lead that is not a positive integer strictly less than the
   effective tenant idle timeout makes the server reject the tenant configuration as invalid under
   PREETS-TENANT-004, without substituting the default. When the warning lead is omitted, an effective idle timeout
   greater than the default warning lead yields a warning the default warning lead before the deadline; an effective
   idle timeout not greater than the default warning lead yields no warning. Disabled warnings do not disable
   authoritative expiration.
2. When the warning is enabled, all open tabs sharing the session display the blocking warning when the deadline is
   the warning lead away, except a tab showing PREETS-SESSION-014's logout-incomplete notice. A renewal adopts the tenant’s effective warning lead at that time; sharing tabs use the
   warning lead and deadline associated with that renewal. Configuration changes need not affect all sessions
   simultaneously.
3. Activating Continue or Keep working before expiration constitutes qualifying activity, renews the authoritative deadline, and dismisses warnings across the other tabs.
4. A continuation reaching the server at or after expiration does not restore the expired session.
5. The warning is exposed programmatically so that assistive technology can announce and present it: when it opens, it is exposed as a modal dialog whose accessible name identifies it and whose accessible description carries its explanation, Continue is exposed as a button with an accessible name, and focus moves into the warning; keyboard users can activate Continue with visible focus. While the warning is blocking, focus and interaction cannot reach background application content. After successful continuation, focus returns to an appropriate application control.
6. When the warning is enabled, it opens in every running sharing tab, except a tab showing PREETS-SESSION-014's
   logout-incomplete notice, within the synchronization bound of the moment
   the deadline is the warning lead away, and a successful Continue dismisses it in every other sharing tab within
   the synchronization bound of the renewal response.
7. When the warning is enabled and the server is reachable, a tab that resumes before its locally known deadline
   confirms the session with the server before it shows the warning. Within the synchronization bound of resuming, it shows the warning, unless it shows PREETS-SESSION-014's logout-incomplete notice, if the confirmed deadline is the warning
   lead away or less, shows no warning if the confirmed deadline is further away, and ends its view, as PREETS-SESSION-014 sets, if
   the session ended. A tab resumed past its locally known deadline follows PREETS-SESSION-010 AC8 and AC9.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

Whether a warning already open when a tab was suspended stays shown until the server answers on resume is undecided.
