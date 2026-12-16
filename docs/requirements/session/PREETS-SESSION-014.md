---
id: PREETS-SESSION-014
classifications:
  - Functional
  - Security
---

# What a person is told when a session ends

## Description

Except as the next three paragraphs set, an open tab whose page's session is no longer valid must end its view with
exactly one of the following:

- the expired state, if the session ended by reaching its deadline and no unresolved logout of it existed when it did;
- the signed-out notice, otherwise.

An open tab whose session's record was removed, or became unrecognized state, before its deadline by anything other
than a logout or a new session established for the same browser, and whose first confirmation with the server after
that answers after the deadline, may show the expired state instead.

PREETS-SESSION-007's recovery content, not either view, must answer a protected Server Action that a session no longer
valid denied. A back/forward-cache restoration of a page, while the browser carries no valid session of the page's
tenant, must follow PREETS-SESSION-004's fresh entry instead of either view.

Once a logout is answered, the tab it was sent from must end as the logout paragraph below sets, instead of as the
first paragraph sets.

The signed-out notice must say that the page's session ended. It must not say that the session expired, and it must
say that the person is signed out only if a logout ended the page's session. It must offer a Login action, and it must
never start a sign-in by itself or return its page to protected content.

A logout must end the valid session of its tenant that it carries, if any, unless it is sent from a tab whose page's
session is not that session. A logout sent from such a tab must end nothing and renew nothing, and that tab must end
its view. A logout must not tell the person that they are signed out while the browser carries a valid session of the
logout's tenant; it must tell them the browser is still signed in. A logout that ends nothing while the browser
carries no valid session of its tenant must end on the signed-out page.

## Rationale

A person decides what to do next from what the page tells them. A page that says a session expired after the person
logged out, or after a new sign-in replaced it, gives a false reason for the end. A page that says the person is signed
out while the browser still holds a valid session invites them to leave a workstation that anyone can still use to
read and change participants' records. A logout sent from a tab left open on an earlier session must not end the
session the person is using in another tab, because the person asked to leave the session that tab shows, not the
current one.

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

   The last row covers a record removed, or become unrecognized state, by anything other than a logout or a new session
   established for the same browser. An open tab whose first confirmation with the server after that answers after the
   session's deadline may show the expired state instead. PREETS-SESSION-007 AC5 sets what recovery content says in
   that case, without this exception. Once a logout is answered, the tab it was sent from ends as AC6 sets instead.
2. The signed-out notice says that the page's session ended and never says that the session expired. It says that the
   person is signed out only when a logout ended the page's session. Its only cases are the rows of AC1 that show it
   and the outcomes AC6 allows; PREETS-SESSION-007's recovery content after a denied Server Action is not the
   signed-out notice.
3. Once the signed-out notice replaces protected content, no protected text from earlier responses remains in the
   tab's document, inline script content included. Values that remain only in the page's script memory, which cannot
   be cleared without loading a new document, are outside this criterion.
4. The signed-out notice is exposed programmatically so that assistive technology can present it: its explanation is
   exposed in the accessibility tree, and its Login action is exposed as a control with an accessible name. Keyboard
   users can locate and activate the Login action with visible focus. In the tab the person logged out from, focus
   moves to the signed-out notice when that tab shows it; in every other tab, showing the notice does not move focus.
5. The signed-out notice never starts a sign-in by itself, and no later message, answer or renewal returns its page to
   protected content. A sign-in starts from the notice only when the person activates its Login action.
6. Once a logout is answered, the tab it was sent from ends as follows:
   - a logout that ended a valid session ends on the signed-out notice or on the signed-out page, which tells the
     person they are signed out;
   - a logout that ended nothing, while the browser carries a valid session of the logout's tenant, ends the tab's
     view with a notice that its page's session ended and that the browser is still signed in, and never tells the
     person they are signed out;
   - a logout that ended nothing, while the browser carries no valid session of the logout's tenant, ends on the
     signed-out page.

   While the session store cannot answer, a logout is answered as PREETS-SESSION-006 AC4 sets.
7. A logout ends the valid session of its tenant that it carries, if any. A logout sent from a tab whose page's session
   is not the session the logout carries ends no session and renews no session, and that tab ends as AC6 sets.
8. A back/forward-cache restoration of a page while the browser carries no valid session of the page's tenant follows
   PREETS-SESSION-004's fresh-entry policy, and shows neither the expired state nor the signed-out notice. This holds
   whichever ending in AC1 ended the page's session, and whether or not the page's locally known deadline had passed.
   A page whose page's session is no longer valid, restored while the browser carries a valid session of the page's
   tenant, is an open tab under AC1, whichever ending in AC1 ended the page's session.

## Verification Plan

Browser Gherkin with controllable time and two or more tabs of one tenant in one browser establishes AC1: for each row
of its table, every open tab of the ended session shows that row's view, and no tab of a logged-out or replaced session
shows the expired state. The row for a deadline reached during an unresolved logout needs a logout whose answer is
held back until after the deadline; the evidence names how it holds the answer back. Evidence for a removed record
establishes the signed-out notice for a tab that confirms before the deadline, and records the AC1 exception for a tab
that first confirms after it rather than requiring either view.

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
session valid with its deadline unchanged, ends that tab's view, and tells the person the browser is still signed in
and never that they are signed out. Other open tabs of the logged-out session show the view AC1 sets. An observation of the
session store or of a later request admitted on the browser's session shows the session unchanged; a page's text alone
does not establish it.

Browser evidence establishes AC8 for a page restored from the back/forward cache while the browser carries no valid
session of the page's tenant, after each ending in AC1, both before and after its locally known deadline: the
restoration starts PREETS-SESSION-004's fresh entry and shows neither view. It also shows that a page restored while
the browser carries a valid session of its tenant, after a new sign-in replaced the page's session and after its
session expired and the person signed in again, shows the view AC1 sets.

Evidence assumptions follow the shared session context. Unresolved verification conditions follow the Open questions
below.

## Open questions

How soon a running tab must end its view after a new session established for the same browser ended its page's
session, or after its session's record was removed or became unrecognized state, is undecided. PREETS-SESSION-010
bounds that time only for a renewal, a logout and expiration.

## Related requirements

- [PREETS-SESSION-001](PREETS-SESSION-001.md) AC2 designates logout and the signed-out page public.
- [PREETS-SESSION-007](PREETS-SESSION-007.md) sets what recovery content says after a denied Server Action.
- [PREETS-SESSION-010](PREETS-SESSION-010.md) bounds when each tab ends its view after a logout or expiration, and AC5
  sets which tabs a logout logs out.
- [PREETS-SESSION-012](PREETS-SESSION-012.md) sets what the expired state does.

## Shared context

The [session scope, shared limits and verification context](../context/session-management.md) apply to this contract.
