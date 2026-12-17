# Tab coordination rules

What the coordination tag lets a request or a tab do. [tabs.md](tabs.md) checks the claims that tabs acting at once
could break; these hold for one request or one message at a time. Each claim's sentence is in the
[claim map](README.md#claim-map), and the terms are under [Terms](README.md#terms).

## Another session's coordination tag

SPEC-SESSION-051 and 054 hold for one activity report or logout at a time.

### Properties

- A tab's activity report and logout each carry the coordination tag of the snapshot the tab holds. The server
  compares it with the coordination tag of the session the request's session identifier names.
- SPEC-SESSION-054: a page served under a session carries that session's coordination tag for a logout sent from it
  without page scripts, so a logout sent without page scripts carries the same tag as one a tab sends, and a page left
  open across a new sign-in ends nothing either way. Only a logout from a page that has no page's session, such as a
  public page, carries no tag.
- When the two differ, the request changes no session: it renews nothing and ends nothing, and the session its session
  identifier names keeps its deadline, warning lead and revision. This holds whatever session the request carries.
- For an activity report, the tags are compared before the session store is asked, so the report gets the
  [answer for another session](README.md#terms), and the tab ends its view as [tabs.md](tabs.md) says, never taking
  the answer for a renewal. What a logout gets is in the [sign-in rules](../sign_in/rules.md#logout).
- The comparison uses only the two tags. It never depends on the request's tenant or on which tab sent it.
- A tab keeps the coordination tag of the snapshot it holds for as long as its page lives, so a tab left open across a
  logout and a new sign-in in the same browser carries the earlier session's tag, and its reports change nothing.

### Named examples

The browser holds session `s2` after a new sign-in. `tag(s)` is the coordination tag of session `s`. Each logout sent
with page scripts here reaches the session store before its logout cutoff; the [sign-in
rules](../sign_in/rules.md#logout) give late ones.

| Request                              | Session it carries | Tag it carries | Changes                               |
| ------------------------------------ | ------------------ | -------------- | ------------------------------------- |
| Activity report, tab of `s2`         | `s2`, valid        | `tag(s2)`      | Renews `s2`                           |
| Activity report, tab left on `s1`    | `s2`, valid        | `tag(s1)`      | Nothing                               |
| Continue, tab left on `s1`           | `s2`, valid        | `tag(s1)`      | Nothing                               |
| Logout, tab left on `s1`             | `s2`, valid        | `tag(s1)`      | Nothing                               |
| Logout, tab of `s2`                  | `s2`, valid        | `tag(s2)`      | Ends `s2`                             |
| Logout without scripts, page of `s1` | `s2`, valid        | `tag(s1)`      | Nothing                               |
| Logout from a public page            | `s2`, valid        | None           | Ends `s2`                             |
| Activity report, tab of `s1`         | `s1`, ended        | `tag(s1)`      | Nothing; unauthenticated at admission |

## What the coordination tag grants

SPEC-SESSION-052 holds for one request, message or stored record at a time.

### Properties

- The coordination tag is computed one way from the session identifier, so knowing a tag gives no way to the session
  identifier, and the computation is collision resistant, so two sessions, which never share a session identifier,
  never share a tag either.
- Which session a request carries comes only from its session identifier, as
  [session_admission](../session_admission/README.md) says. A tag never names the session a request carries: it can
  make a report or logout change nothing, under SPEC-SESSION-051, and never lets a request in.
- Every cross-tab message, and every record a tab stores for other tabs, holds only these: coordination tags,
  revisions, deadlines and warning leads, server times, kinds of qualifying activity, end causes, logout attempts with
  the latest moment each can still end its session, and the kind of message. None holds the session identifier,
  anything from which it can be computed, or protected content.
- A page holds its session identifier only where the browser keeps it out of page scripts, so no tab can put it in a
  message or record by mistake.

### Named examples

| Item                                                 | Holds                                     | Grants                                                                     |
| ---------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------- |
| Renewal message                                      | Tag, revision, deadline, warning lead     | Nothing; other tabs may adopt it                                           |
| Ended message and the stored end record              | Tag, end cause                            | Nothing; other tabs end their view                                         |
| Stored record of a logout in progress                | Tag, attempt, latest moment it can end it | Nothing; other tabs confirm                                                |
| Page served under `s1`, for a logout without scripts | Tag of `s1`                               | Nothing; a logout from it ends `s1` only while it is the browser's session |
| Request with a tag and no session                    | Tag                                       | Nothing; unauthenticated                                                   |
| Report with `tag(s1)` and `s2`'s identifier          | Tag of `s1`, session identifier of `s2`   | Nothing; `s2` unchanged                                                    |
