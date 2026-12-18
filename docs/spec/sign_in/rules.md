# Sign-in rules

What a sign-in transaction asks for, when fresh authentication is confirmed, what an established callback sets, what a
logout answers and what the signed-out page says. [callback.md](callback.md) checks each callback's outcome and
[transactions.md](transactions.md) the races between callbacks; these hold for one request at a time. Each claim's
sentence is in the [claim map](README.md#claim-map).

## Starting a sign-in transaction

### Properties

- SPEC-SESSION-035: a sign-in requested by a request that carries a valid session of its resolved tenant starts no
  sign-in transaction and sends the browser straight to the page it asked to return to, so a valid session is reused
  and a second tab never signs in on its own. A session that has ended, or one of another tenant, is no reason to skip.
- SPEC-SESSION-022: a sign-in transaction takes its identity provider from the tenant configuration of the resolved
  tenant of the request that starts it, and records that tenant's alias as its tenant. It never takes the identity
  provider from the browser, from a session, or from another tenant's tenant configuration.
- SPEC-SESSION-023: every sign-in transaction asks the identity provider to authenticate the user afresh, accepting no
  earlier authentication however recent, whether or not the browser held a session before.
- SPEC-SESSION-024 and 038: a sign-in transaction records its start as the moment on the shared clock at which it is
  written, which SPEC-SESSION-024's window starts from, and it lasts the sign-in transaction lifetime, one value from
  system configuration, the same for every tenant, whose rules are in the shared
  [system configuration rules](../model/system_configuration.md#sign-in-transaction-lifetime) (SPEC-CONFIG-005).
- SPEC-SESSION-032: the page to return to is a path on the tenant's own origin. Anything else is replaced by the
  tenant's home page, whether sign-in starts a transaction or, under SPEC-SESSION-035, returns at once.

### Named examples

| Request                                                                | Session it carries                | Starts a transaction?                    | Identity provider            |
| ---------------------------------------------------------------------- | --------------------------------- | ---------------------------------------- | ---------------------------- |
| Page on `springfield`, no session                                      | None                              | Yes                                      | `springfield`'s              |
| Login action on `springfield`                                          | `s1`, ended, tenant `springfield` | Yes                                      | `springfield`'s              |
| Login action on `springfield`                                          | `s1`, valid, tenant `springfield` | No, returns at once                      | None                         |
| Login action on `springfield` returning to `https://elsewhere.example` | `s1`, valid, tenant `springfield` | No, returns to `springfield`'s home page | None                         |
| Login action on `springfield`                                          | `s2`, valid, tenant `north-shore` | Yes                                      | `springfield`'s              |
| Sign-in naming `north-shore`'s provider on `springfield`               | None                              | Yes                                      | `springfield`'s, never named |

## A sign-in start that is not a navigation

A sign-in start is any request for the public resource that begins a sign-in, whoever makes it; a Login action, and
session admission's answer to a document entry, send the browser to it. SPEC-SESSION-043 holds one request at a time,
so that a request a page makes on its own, such as a background fetch, a link prefetch or an image, cannot start a
sign-in transaction that takes the place of one already in progress in that browser.

### Properties

- SPEC-SESSION-043: a sign-in start that Fetch Metadata marks as not a navigation starts no sign-in transaction and
  changes nothing the browser holds for sign-in or for its session, such as a cookie. Once its tenant resolves, it gets
  HTTP 401.
- SPEC-SESSION-043: Fetch Metadata decides whether a sign-in start is a navigation. The HTTP 401 a sign-in start that
  is not a navigation gets is the plain unauthorized response, with no recovery content and no Login action, since no
  person is looking at it.
- SPEC-SESSION-043: a tenant failure keeps its own answer. A sign-in start that is not a navigation and ends as tenant
  not found or configuration failure gets what that outcome gets for any request, never HTTP 401.
- SPEC-SESSION-043 and 035: the session the request carries changes nothing. A sign-in start that is not a navigation
  gets HTTP 401 even when it carries a valid session of its resolved tenant; SPEC-SESSION-035's return at once is for a
  navigation.
- SPEC-SESSION-043: every sign-in a person asks for is a navigation. A Login action sends the browser to the sign-in
  start as a navigation, and so does session admission's answer to a document entry that starts sign-in, so no sign-in
  a person asks for, explicit recovery included, is refused.
- SPEC-SESSION-043: a sign-in start that carries no Fetch Metadata counts as a navigation, and the properties under
  [Starting a sign-in transaction](#starting-a-sign-in-transaction) apply to it. At sign-in start, the person or client
  asked to sign in, and refusing would break browsers that send no Fetch Metadata. Session admission classifies a
  request without Fetch Metadata by
  [its own rule](../session_admission/rules.md#document-entries-and-application-requests).
- SPEC-SESSION-043: the accepted cost is that a background request the browser marks as a navigation, or sends with
  no Fetch Metadata, still starts a sign-in transaction. Such requests are a background GET in a browser that sends no
  Fetch Metadata, a speculative prefetch or pre-rendering, which browsers mark as a navigation, and a page loaded into a
  frame.

### Named examples

| Sign-in start on `springfield`                               | Fetch Metadata   | Session it carries                | Starts a transaction? | Changes what the browser holds? | Gets                                      |
| ------------------------------------------------------------ | ---------------- | --------------------------------- | --------------------- | ------------------------------- | ----------------------------------------- |
| From a Login action the person follows                       | Navigation       | None                              | Yes                   | Yes                             | Sent to `springfield`'s identity provider |
| From a Login action, in a browser sending none               | None             | None                              | Yes                   | Yes                             | Sent to `springfield`'s identity provider |
| From session admission's answer to a document entry          | Navigation       | `s1`, ended, tenant `springfield` | Yes                   | Yes                             | Sent to `springfield`'s identity provider |
| Link prefetch                                                | Not a navigation | None                              | No                    | No                              | HTTP 401                                  |
| Fetch by a page script                                       | Not a navigation | None                              | No                    | No                              | HTTP 401                                  |
| Image whose address is the sign-in start                     | Not a navigation | None                              | No                    | No                              | HTTP 401                                  |
| Link prefetch                                                | Not a navigation | `s1`, valid, tenant `springfield` | No                    | No                              | HTTP 401                                  |
| Speculative prefetch                                         | Navigation       | None                              | Yes                   | Yes                             | Sent to `springfield`'s identity provider |
| Link prefetch, on a host whose alias has no tenant file      | Not a navigation | None                              | No                    | No                              | What tenant not found gets                |
| Link prefetch, while the configuration directory is unusable | Not a navigation | None                              | No                    | No                              | What configuration failure gets           |

## Confirming fresh authentication

### Properties

- SPEC-SESSION-024: fresh authentication is confirmed only when the ID token names an authentication time, and that
  time is no earlier than the sign-in transaction's start less 30 seconds and no later than the callback's moment on
  the shared clock plus 30 seconds. Both bounds are inclusive. An ID token with no authentication time is **missing**
  evidence; one outside the bounds is **stale** evidence. Both are denials, the same for the user.
- SPEC-SESSION-024: the 30-second tolerance is one fixed value, the same for every tenant and identity provider, and
  allows for the identity provider's clock differing from the shared clock.
- SPEC-SESSION-024: the window is bound to the sign-in transaction the callback consumes, so an authentication time
  recent by the callback's clock alone, but older than the transaction, is stale.
- SPEC-SESSION-039: before its authentication time is read, an ID token must pass every one of these checks, or the
  callback is denied: its signature verifies against the identity provider's keys; its issuer is the identity provider
  the sign-in transaction was started with; its audience is the identity provider's registration for that tenant; and
  its one-time value is the one the sign-in transaction holds.
- SPEC-SESSION-024 and 039: an identity provider that never gives an authentication time, or always gives a stale one,
  fails every callback of its tenant, with no setting that lets it through. Each callback is judged by itself; nothing
  remembers a tenant as unsupported.

### Named examples

The sign-in transaction started at 10:00:00 on the shared clock.

| Callback at | Authentication time | Confirmed?  | Why                                       |
| ----------- | ------------------- | ----------- | ----------------------------------------- |
| 10:01:00    | 10:00:40            | Yes         | Inside both bounds                        |
| 10:01:00    | 09:59:30            | Yes         | Exactly the start less 30 seconds         |
| 10:01:00    | 09:59:29            | No, stale   | One second before the lower bound         |
| 10:01:00    | 10:01:30            | Yes         | Exactly the callback plus 30 seconds      |
| 10:01:00    | 10:01:31            | No, stale   | One second after the upper bound          |
| 10:01:00    | 09:40:00            | No, stale   | Single sign-on from before the start      |
| 10:01:00    | None                | No, missing | The ID token names no authentication time |

## What an established callback sets

### Properties

- SPEC-SESSION-026: the new session's user is the one the ID token names, and its tenant is the sign-in transaction's
  tenant, which [callback.md](callback.md) checks is the callback's resolved tenant. It takes neither from the browser
  nor from a session the request carried.
- SPEC-SESSION-033: the new session's identifier is drawn afresh, so no session, ended or valid, ever had it, and no
  value the browser sent becomes it.
- SPEC-SESSION-034: ending the valid session of its tenant that the request carried and writing the new session are
  one write, so the browser is never left with both valid, nor with neither after an answered write. The carried
  session ends whatever user it belongs to; a session of another tenant is never ended (PREETS-SESSION-010 AC6). A
  session a callback ends is an ended session, as one logged out is.
- SPEC-SESSION-032: the browser goes to the sign-in transaction's return page, a path on the tenant's own origin, and
  never to an address the callback itself supplies.
- SPEC-SESSION-013 and 014: the new session's deadline and warning lead are set as SPEC-SESSION-013 and 014 in
  [session_lifetime](../session_lifetime/README.md) say.

### Named examples

| Callback on `springfield` for transaction of                 | ID token user | Request carried                  | New session               | Ends | Goes to                |
| ------------------------------------------------------------ | ------------- | -------------------------------- | ------------------------- | ---- | ---------------------- |
| `springfield`, return page `/roster`                         | `u1`          | Nothing                          | `s9`, `u1`, `springfield` | —    | `/roster`              |
| `springfield`, return page `/roster`                         | `u2`          | `s1`, valid, `u1`, `springfield` | `s9`, `u2`, `springfield` | `s1` | `/roster`              |
| `springfield`, return page `/`                               | `u1`          | `s1`, ended                      | `s9`, `u1`, `springfield` | —    | `/`                    |
| `springfield`, return page `/`                               | `u1`          | `s2`, valid, `u1`, `north-shore` | `s9`, `u1`, `springfield` | —    | `/`                    |
| `springfield`, callback supplies `https://elsewhere.example` | `u1`          | Nothing                          | `s9`, `u1`, `springfield` | —    | The transaction's page |

## Logout

### Properties

- SPEC-SESSION-036 and 056: a logout is a designated public resource, so admission never refuses it, and it takes a
  resolved tenant like sign-in. It ends the valid session of its resolved tenant that it carries, if any, when it
  reaches the session store before its logout cutoff, and gets the signed-out page; one that carries another session's
  coordination tag, and one that reaches the store at or after its cutoff, end nothing, and their answers are as below.
- SPEC-SESSION-036: a logout that carries a session that has already ended ends nothing and gets the signed-out page,
  as a logout of a valid session does. So does one that carries a valid session of another tenant, which it leaves
  alone (SPEC-SESSION-016), and one that carries no session, which asks the session store nothing.
- SPEC-SESSION-056: a logout that carries a session gets the signed-out page only once the session store has answered;
  when it cannot answer, the logout gets HTTP 500, since whether the session ended is unknown.
- A logout that carries another session's [coordination tag](../tab_coordination/README.md#terms) ends nothing, as [tab
  coordination](../tab_coordination/rules.md#another-sessions-coordination-tag) says (SPEC-SESSION-051), and is answered
  from what the session store says of the session it carries, as every logout that carries a session is. When the store
  answers that it carries a valid session of its own tenant, the logout gets the [answer for another
  session](../tab_coordination/README.md#terms), and the tab it was sent from shows the signed-out notice saying that
  the browser is still signed in (PREETS-SESSION-014 AC6), never the signed-out page, which would tell the person they
  are signed out. When the store answers that it carries no valid session of its own tenant, the logout gets the
  signed-out page (SPEC-SESSION-036); when the store cannot answer, HTTP 500 (SPEC-SESSION-056). Which logouts carry a
  tag is SPEC-SESSION-054 in [tab coordination](../tab_coordination/rules.md#another-sessions-coordination-tag); a
  logout that carries no coordination tag, such as one sent from a public page, ends the valid session it carries as
  above. The answer for another session is judged from the read of the logout that gets it.
- SPEC-SESSION-056, 057 and 058: a logout sent with page scripts carries the moment its tab sent it, as the tab reckons
  the shared clock, and its logout cutoff is one logout window, 10 seconds, after that moment (PREETS-SESSION-014 AC7).
  A logout that reaches the session store at or after its cutoff ends nothing and renews nothing, and the browser keeps
  carrying the session it carries. The session store judges the cutoff on the shared clock in the same step in which it
  would end the session, so no confirmation answered after the cutoff can find the session valid and the logout end it
  afterwards. When the store answers that this session is still a valid session of the logout's tenant, and the logout
  carries its tag or no tag, the logout gets the logout-incomplete answer, which tells the tab that the logout ended
  nothing and that the session it carries is still valid, and the tab it was sent from shows the logout-incomplete
  notice, which says the logout did not take effect and that the browser is still signed in (014 AC6, AC9); a tab that
  has no page's session shows it on the signed-out page. A late logout that carries another session's coordination tag
  gets the answer for another session, as above, and one whose session is no longer valid gets the signed-out page
  (SPEC-SESSION-036). A logout made without page scripts carries no sending moment, so it has no cutoff.
- SPEC-SESSION-053: a logout that gets the signed-out page, or the logout-incomplete answer from a page that has no
  page's session, sends the browser to the signed-out page with the coordination tag of the session the logout carried,
  and the signed-out page is shown by its own request, which reads the session that request carries. When that request
  carries no valid session of its tenant, the page tells the person they are signed out. When it carries the valid
  session whose tag the logout handed on, the logout ended nothing, and the page shows the logout-incomplete notice.
  When it carries another valid session of its tenant, the page shows the signed-out notice, saying that a session ended
  and that the browser is still signed in. When the session store cannot answer that request, the request ends session
  unavailable and gets HTTP 500, as for any resource (SPEC-SESSION-019), so the page never guesses. So no tab ends on a
  page that tells a signed-in person they are signed out, and a sign-in in another tab that completes while a logout is
  in flight, ending the session the logout carries and establishing another, leaves the tab on the signed-out notice,
  since the request that shows the page carries the new session. The tag grants nothing, as SPEC-SESSION-052 says; it
  only tells the page which notice applies. It travels with the browser's next request for the signed-out page only,
  never in the page's address, so neither telemetry nor the browser's history holds it.

### Named examples

`tag(s)` is the coordination tag of session `s`; a logout sent from a tab of session `s0`, left open across a new
sign-in, carries `tag(s0)`.

| Logout on `springfield` carrying                                         | Session store | Changes   | Gets                                                 |
| ------------------------------------------------------------------------ | ------------- | --------- | ---------------------------------------------------- |
| `s1`, valid, `springfield`                                               | Answers       | Ends `s1` | Signed-out page                                      |
| `s1`, ended by its deadline                                              | Answers       | Nothing   | Signed-out page                                      |
| `s1`, ended by an earlier logout                                         | Answers       | Nothing   | Signed-out page                                      |
| `s2`, valid, `north-shore`                                               | Answers       | Nothing   | Signed-out page                                      |
| No session                                                               | Not asked     | Nothing   | Signed-out page                                      |
| `s1`, valid, `springfield`                                               | No answer     | Unknown   | HTTP 500                                             |
| `s1`, valid, `springfield`, with `tag(s0)`                               | Answers       | Nothing   | The answer for another session: still signed in      |
| `s1`, ended by its deadline, with `tag(s0)`                              | Answers       | Nothing   | Signed-out page                                      |
| `s2`, valid, `north-shore`, with `tag(s0)`                               | Answers       | Nothing   | Signed-out page                                      |
| `s1`, valid, `springfield`, with `tag(s0)`                               | No answer     | Nothing   | HTTP 500                                             |
| `s1`, valid, `springfield`, at its cutoff, with `tag(s1)`                | Answers       | Nothing   | The logout-incomplete answer                         |
| `s1`, valid, `springfield`, at its cutoff, from a public page            | Answers       | Nothing   | The logout-incomplete answer, on the signed-out page |
| `s1`, ended by its deadline, at its cutoff                               | Answers       | Nothing   | Signed-out page                                      |
| `s1`, valid, `springfield`, without page scripts, long after it was sent | Answers       | Ends `s1` | Signed-out page                                      |

The signed-out page on `springfield`, shown after a logout that carried `s1`:

| The request that shows it carries                                  | Shows                                                      |
| ------------------------------------------------------------------ | ---------------------------------------------------------- |
| `s1`, now ended                                                    | Signed-out page: signed out                                |
| No session                                                         | Signed-out page: signed out                                |
| `s3`, valid, `springfield`, from a sign-in in another tab          | Signed-out notice: the session `s1` ended; still signed in |
| `s1`, still valid, after a logout from a public page at its cutoff | Logout-incomplete notice                                   |
| `s2`, valid, `north-shore`                                         | Signed-out page: signed out                                |
| Anything, while the session store cannot answer                    | HTTP 500 (SPEC-SESSION-019)                                |
