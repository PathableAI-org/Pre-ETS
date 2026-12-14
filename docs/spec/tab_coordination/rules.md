# Tab coordination rules

What the coordination tag lets a request or a tab do. [tabs.md](tabs.md) checks the claims that tabs acting at once
could break; these hold for one request or one message at a time. Each claim's sentence is in the
[claim map](README.md#claim-map), and the terms are under [Terms](README.md#terms).

## Another session's coordination tag

SPEC-SESSION-051 holds for one activity report or logout at a time.

### Properties

- An activity report and a logout each carry the coordination tag of the session the sending tab holds. The server
  compares it with the coordination tag of the session the request's session identifier names, after admission's checks
  and before any write.
- When the two differ, the request is refused and changes no session: it renews nothing and ends nothing, and the
  session its session identifier names keeps its deadline, warning lead and revision. The refusal tells the tab that
  the session it holds is no longer the browser's session, so the tab ends its view as
  [tabs.md](tabs.md) says, and never takes the refusal for a renewal.
- An activity report or logout that carries no coordination tag is refused the same way, so a tab that never held a
  snapshot cannot renew or end a session.
- The comparison uses only the two tags. It never depends on the request's tenant, which admission has already
  compared, or on which tab sent it.
- A tab keeps the coordination tag of the snapshot it holds for as long as its page lives, so a tab left open across a
  logout and a new sign-in in the same browser carries the earlier session's tag, and its reports change nothing.

### Named examples

The browser holds session `s2` after a new sign-in. `tag(s)` is the coordination tag of session `s`.

| Request                         | Session it carries | Tag it carries | Changes                               |
| ------------------------------- | ------------------ | -------------- | ------------------------------------- |
| Activity report, tab of `s2`    | `s2`, valid        | `tag(s2)`      | Renews `s2`                           |
| Activity report, tab left on s1 | `s2`, valid        | `tag(s1)`      | Nothing; refused                      |
| Continue, tab left on `s1`      | `s2`, valid        | `tag(s1)`      | Nothing; refused                      |
| Logout, tab left on `s1`        | `s2`, valid        | `tag(s1)`      | Nothing; refused, `s2` stays valid    |
| Logout, tab of `s2`             | `s2`, valid        | `tag(s2)`      | Ends `s2`                             |
| Activity report, no tag         | `s2`, valid        | none           | Nothing; refused                      |
| Activity report, tab of `s1`    | `s1`, ended        | `tag(s1)`      | Nothing; unauthenticated at admission |

## What the coordination tag grants

SPEC-SESSION-052 holds for one request, message or stored record at a time.

### Properties

- The coordination tag is computed one way from the session identifier, so knowing a tag gives no way to the session
  identifier. Two sessions never share a tag, because two sessions never share a session identifier.
- Admission reads only the session identifier a request presents. A request that presents a tag and no session
  identifier, or a tag and another session's identifier, is admitted only as that identifier allows: the tag is
  compared after admission and can only refuse, never admit.
- A cross-tab message and a record a tab stores for other tabs hold only these: coordination tags, revisions,
  deadlines and warning leads on the shared clock, server times, kinds of qualifying activity, end causes, logout
  attempt identifiers with the latest moment each attempt can still end its session, and the kind of message. None holds
  the session identifier, anything from which it can be computed, or protected content.
- A page holds its session identifier only where the browser keeps it out of page scripts, so no tab can put it in a
  message or record by mistake.

### Named examples

| Item                                           | Holds                                                | Grants                              |
| ---------------------------------------------- | ---------------------------------------------------- | ----------------------------------- |
| Renewal message                                | Tag, revision, deadline, warning lead                | Nothing; other tabs may adopt it    |
| Ended message and the stored end record        | Tag, end cause, moment                               | Nothing; other tabs end their view  |
| Logout started message and stored attempt      | Tag, attempt identifier, latest moment it can end it | Nothing; other tabs confirm         |
| Activity record shared between tabs            | Tag, kinds of activity, moment of last report        | Nothing                             |
| Current session hint                           | Tag                                                  | Nothing; other tabs confirm         |
| Request with a valid tag and no session        | Tag                                                  | Nothing; unauthenticated            |
| Request with a valid tag and another's session | Tag of `s1`, session identifier of `s2`              | Refused if a report; `s2` unchanged |
