---
id: PREETS-SESSION-014
classifications:
  - Functional
  - Security
dependencies:
  - PREETS-SESSION-004
  - PREETS-SESSION-010
---

# What a person is told when a session ends

## Description

An open tab whose page's session is no longer valid must end its view with exactly one of the following, unless one of
the exceptions below applies:

- the expired state, if the session ended by reaching its deadline and no unresolved logout of it existed when it did;
- the signed-out notice, otherwise.

The exceptions are the following:

- the removed-record exception: a tab may show the expired state instead of the signed-out notice if all of the
  following are true:
  - its session's record was removed, or became unrecognized state, before its deadline;
  - neither a logout nor a new session established for the same browser removed it or made it so;
  - the tab's first confirmation with the server after that answers after the deadline;
- the exception after an expiry: a tab may show the signed-out notice instead of the expired state if all of the
  following are true:
  - its session ended by reaching its deadline, and no unresolved logout of it existed when it did;
  - after the deadline and before the tab ends its view, any of the following happens:
    - a logout of the page's tenant that ends nothing is sent from another tab;
    - a new session of the page's tenant is established for the same browser;
- PREETS-SESSION-007's recovery content, not either view, answers a protected Server Action that a session no longer
  valid denied;
- a back/forward-cache restoration of a page, while the browser carries no valid session of the page's tenant, follows
  PREETS-SESSION-004's fresh entry instead of either view;
- once a logout is answered, the tab it was sent from ends as the logout rules below set; if that tab shows the
  logout-incomplete notice and its page's session later ends, the tab then ends its view as this section sets for that
  ending, and no pre-expiration warning opens over the notice.

The signed-out notice must say that the page's session ended. It must not say that the session expired, and it must
say that the person is signed out only if a logout ended the page's session and the browser carries no valid session of
the page's tenant. Whether the browser carries a valid session is judged when the notice or the signed-out page is
shown. It must offer a Login action, and it must never start a sign-in by itself or return its page to protected
content.

A logout must end the session of its tenant that it carries, if that session is valid or its record is unrecognized
state, unless any of the following is true:

- it is sent from a tab whose page's session is a different session;
- it reaches the session store at or after its logout cutoff.

Such a logout must end nothing and renew nothing, and the browser must keep carrying the session it carried. A
logout's logout cutoff is one logout window after the tab sends the logout, as the tab reckons that time on the shared
clock. The logout window is 10 seconds. A logout made without page scripts has no logout cutoff. Once the
session store has answered a logout, the tab it was sent from must end on the first of the following that applies, on
the signed-out page wherever the tab has no page's session:

- the logout-incomplete notice, if all of the
  following are true:
  - the logout ended nothing;
  - the session it carries is still valid;
  - the tab has no page's session, or its page's session is that session;
- if the browser carries a valid session of the logout's tenant, the signed-out notice, which says that the page's
  session ended and that the browser is still signed in;
- if the logout ended a session, the signed-out notice or the signed-out page, either telling the person they are
  signed out;
- otherwise, the signed-out page.

A logout must never tell the person that they are signed out while the browser carries a valid session of the
logout's tenant.

The expired state is the one [PREETS-SESSION-012](PREETS-SESSION-012.md) sets, and
[PREETS-SESSION-010](PREETS-SESSION-010.md) bounds when each tab ends its view.

Connection-loss behavior is outside this contract.

## Rationale

A person decides what to do next from what the page tells them. A page that says a session expired after the person
logged out, or after a new sign-in replaced it, gives a false reason for the end. A page that says the person is signed
out while the browser still holds a valid session invites them to leave a workstation that anyone can still use to
read and change participants' records. A logout sent from a tab left open on an earlier session must not end the
session the person is using in another tab, because the person asked to leave the session that tab shows, not the
current one. A logout whose answer is lost must stop being unresolved at some point, so a logout can end its session
only until its logout cutoff. The logout window is long enough that ordinary delivery delays do not defeat a logout,
and short enough that a lost logout soon stops being unresolved; the
logout-incomplete notice tells the person that the logout did not take effect, so they do not leave a workstation
that is still signed in. A tab that has not yet ended its view of an expired session when a later logout or sign-in in the same
browser happens may learn of that event first; the signed-out notice it may then show conceals the page as the expired
state does, and says neither that the session expired nor that the person is signed out.

## Acceptance criteria

1. An open tab ends its view of a session that is no longer valid as the following table sets, by how the session
   ended:

   | How the session ended                                                     | View              |
   | ------------------------------------------------------------------------- | ----------------- |
   | It ended by reaching its deadline, with no unresolved logout of it        | Expired state     |
   | It ended by reaching its deadline during an unresolved logout of it       | Signed-out notice |
   | A logout in any tab ended it                                              | Signed-out notice |
   | A new session established for the same browser ended it                   | Signed-out notice |
   | Its record was removed, or became unrecognized state, before its deadline | Signed-out notice |

   Under the removed-record exception, an open tab may show the expired state instead of the signed-out notice, and
   only that tab, if all of the following are true:
   - its session's record was removed, or became unrecognized state, before its deadline;
   - neither a logout nor a new session established for the same browser removed it or made it so;
   - the tab's first confirmation with the server after that answers after the deadline.

   PREETS-SESSION-007 AC5 sets what recovery content says in that case, without this exception.

   Under the exception after an expiry, an open tab may show the signed-out notice instead of the expired state if all
   of the following are true:
   - its session ended by reaching its deadline, and no unresolved logout of it existed when it did;
   - after the deadline and before the tab ends its view, any of the following happens:
     - a logout of the page's tenant that ends nothing is sent from another tab;
     - a new session of the page's tenant is established for the same browser.

   A tab that shows the logout-incomplete notice and whose page's session later ends ends its view as this criterion
   sets for that ending, and no pre-expiration warning opens over the notice. Apart from that, once a logout is
   answered, the tab it was sent from ends as AC6 sets instead of as the table and these exceptions
   set. A logout sent from a page that has no page's session, and a logout made without page scripts, are
   not unresolved logouts of the session, so open tabs whose session reaches its deadline before that logout is
   answered show the expired state.
2. The signed-out notice says that the page's session ended and never says that the session expired. It says that the
   person is signed out only when a logout ended the page's session and the browser carries no valid session of the
   page's tenant, judged when the notice is shown. Its only cases are the rows of AC1 that show it, AC1's exception
   after an expiry, and the outcomes AC6 allows; PREETS-SESSION-007's recovery content after a denied Server Action is
   not the signed-out notice.
3. Once the signed-out notice replaces protected content, no protected text from earlier responses remains in the
   tab's document, inline script content included. Values that remain only in the page's script memory, which cannot
   be cleared without loading a new document, are outside this criterion.
4. The signed-out notice is exposed programmatically so that assistive technology can present it: its explanation is
   exposed in the accessibility tree, and its Login action is exposed as a control with an accessible name. Keyboard
   users can locate and activate the Login action with visible focus. In the tab the person logged out from, focus
   moves to the signed-out notice when that tab shows it; in every other tab, showing the notice does not move focus.
5. The signed-out notice never starts a sign-in by itself, and no later message, answer or renewal returns its page to
   protected content. A sign-in starts from the notice only when the person activates its Login action.
6. Once the session store has answered a logout, the tab it was sent from ends on the first of the following that
   applies, on the signed-out page wherever the tab has no page's session:
   - the logout-incomplete notice, if all of the
     following are true:
     - the logout ended nothing;
     - the session it carries is still valid;
     - the tab has no page's session, or its page's session is that session;
   - if the browser carries a valid session of the logout's tenant, the signed-out notice, which says that the page's
     session ended and that the browser is still signed in, and never that the person is signed out;
   - if the logout ended a session, the signed-out notice or the signed-out page, either telling the person they are
     signed out;
   - otherwise, the signed-out page.

   A logout ended a session only when all of the following were true:
   - the session it carries was valid or its record was unrecognized state;
   - the logout reached the session store before its logout cutoff.

   A logout whose session had already expired, and a logout that reached the session store at or after its logout
   cutoff, ended nothing. Whether the browser carries a valid session is judged when the
   tab ends. For a tab that has a page's session, whether a logout that ended a session ends on the
   signed-out notice or on the signed-out page is not part of this contract. While the session store cannot answer, a
   logout is answered as PREETS-SESSION-006 AC4 sets.
7. A logout ends the session of its tenant that it carries, if that session is valid or its record is unrecognized
   state, except a logout that is either of the following, which ends no session and renews no session:
   - one sent from a tab whose page's session is a different session;
   - one that reaches the session store at or after its logout cutoff.

   Such a logout leaves the browser carrying the session it carried, and the tab it was sent from ends as AC6 sets. A
   logout's logout cutoff is one logout window after the tab sends the logout, as the tab reckons that time on the
   shared clock; a logout made without page scripts has no logout cutoff. A logout sent from a page that has no page's session, such as a public
   page, ends the session it carries on the same condition.
8. A back/forward-cache restoration of a page while the browser carries no valid session of the page's tenant follows
   PREETS-SESSION-004's fresh-entry policy, and shows neither the expired state nor the signed-out notice. This holds
   whichever ending in AC1 ended the page's session, and whether or not the page's locally known deadline had passed.
   A page whose page's session is no longer valid, restored while the browser carries a valid session of the page's
   tenant, is an open tab under AC1, whichever ending in AC1 ended the page's session, and AC1's exceptions apply to it.
9. The logout-incomplete notice says that the logout did not take effect and that the browser is still signed in. It
   never says that the session ended or that the person is signed out, and it offers to log out again. AC3 applies to
   it as to the signed-out notice. Its explanation is exposed in the accessibility tree, its log-out-again action is
   exposed as a control with an accessible name that keyboard users can locate and activate with visible focus, and
   focus moves to the notice when the tab shows it. No later message, answer or renewal returns its page to protected
   content by itself.

## Verification Plan

Browser Gherkin with controllable time and two or more tabs of one tenant in one browser establishes AC1: for each row
of its table, every open tab of the ended session shows that row's view, and no tab of a logged-out or replaced session
shows the expired state. The row for a deadline reached during an unresolved logout needs a logout whose answer is
held back until after the deadline; the evidence names how it holds the answer back. Evidence for an unresolved
logout whose answer is lost establishes that once a tab whose page's session is that session gets an answer to a
confirmation with the server, started after the logout was sent and answered after the logout's cutoff, that shows the
session still valid, a later expiry shows the expired state.

Evidence for AC1's exception after an expiry establishes, for a session that reached its deadline with no unresolved
logout, that a tab which has not yet ended its view when, after the deadline, a logout of the page's tenant that ends
nothing is sent from another tab, or a new sign-in of the page's tenant in the same browser establishes a new session,
shows the expired state or the signed-out notice, and that the notice it shows meets AC2. Evidence for a removed record
establishes the signed-out notice for a tab that confirms before the deadline, and records the removed-record exception
for a tab that first confirms after it rather than requiring either view.

Browser Gherkin establishes AC2 by reading the notice's text after each signed-out-notice row of AC1: it never says
the session expired, and it says the person is signed out only after a logout. Concealment evidence for AC3 must show
that no protected text remains in the document, inline script content included; text checks that skip scripts cannot
establish it. Script memory that cannot be cleared without a new document is a recorded limitation. Browser evidence
reads the rendered accessibility tree to establish AC4's programmatic exposure, completes the Login action by keyboard
with visible focus, and shows that focus moves to the notice in the tab the logout was sent from and in no other tab.
AC4 is a programmatic contract: the accessibility tree does not establish what a particular screen reader announces,
and the contract does not claim it. Browser evidence establishes AC5 by showing that no sign-in starts while the
notice is shown and that a renewal made in another tab, after a new sign-in, leaves the notice in place.

Application/HTTP evidence paired with browser Gherkin establishes AC6 and AC7, with and without page scripts: a
logout of the browser's valid session ends it and tells the person they are signed out; a logout with no valid session
in the browser, including one sent from a tab whose page's session already expired, ends on the signed-out page; and a
logout sent from a tab left on an earlier session, after a new sign-in in the same browser, leaves the browser's
session valid with its deadline unchanged, and ends that tab's view on the signed-out notice, which tells the person
the browser is still signed in and never that they are signed out, and meets AC3 to AC5. A logout sent from a tab whose page's session is the browser's
valid session, or from a page with no page's session, that reaches the session store before its logout cutoff ends
that session. Such a logout that reaches the session store at or after its logout cutoff leaves that session valid
with its deadline unchanged and the browser carrying it, makes no other tab end its view, and ends its tab's view on
the logout-incomplete notice, on the signed-out page for a page with no page's session. The evidence judges the cutoff
as one logout window after the tab sent the logout, on the shared clock: a logout reaching the session store shortly
before that time ends the session, and one reaching it at or after that time does not; the evidence names how it
delays the logout and its tolerance. A logout made without page scripts is never refused for reaching the session
store late. A tab showing the logout-incomplete notice whose session then expires, or is logged out
from another tab, ends its view as AC1 sets, and no pre-expiration warning opens over the notice. Browser evidence
establishes AC9 as it establishes AC2 to AC5 for the signed-out notice: it reads the notice's text, reads the rendered
accessibility tree, completes the log-out-again action by keyboard with visible focus, shows that focus moves to the
notice, shows that no protected text remains in the document, inline script content included, and shows that a
renewal in another tab leaves the notice in place. Other open tabs of the logged-out session show the view AC1
sets. An observation of the
session store or of a later request admitted on the browser's session shows the session unchanged; a page's text alone
does not establish it.

Browser evidence establishes AC8 for a page restored from the back/forward cache while the browser carries no valid
session of the page's tenant, after each ending in AC1, both before and after its locally known deadline: the
restoration starts PREETS-SESSION-004's fresh entry and shows neither view. It also shows that a page restored while
the browser carries a valid session of its tenant, after a new sign-in replaced the page's session and after its
session expired and the person signed in again, shows the view AC1 sets, or the signed-out notice where AC1's exception
after an expiry allows it.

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

Unresolved verification conditions follow the Open questions
below.

## Open questions

Connection-loss behavior, the behavior while the server is unreachable, is undecided and belongs to a future session
requirement, not yet written. Connection-loss behavior includes the warning, expiration at a local deadline or on
resume, concealment of protected content, an offline browser-expiration policy and disabling input outside
server-dependent data-input forms. [PREETS-ONSITE-009](../data-input/PREETS-ONSITE-009.md) covers heartbeat connectivity
and disabled inputs for server-dependent data-input forms.

How soon a running tab must end its view after a new session established for the same browser ended its page's
session, or after its session's record was removed or became unrecognized state, is undecided. PREETS-SESSION-010
bounds that time only for a renewal, a logout and expiration.

What the tab a logout was sent from shows when the session store cannot answer the logout, or when the logout's answer
never reaches that tab while its session stays valid, beyond PREETS-SESSION-006 AC4's rule that the logout does not
report success, is undecided.
