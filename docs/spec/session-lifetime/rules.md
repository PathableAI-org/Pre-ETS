# Session lifetime rules

What creation and renewal set, and which requests change a session. [lifetime.md](lifetime.md) checks the claims that
races between containers could break; these hold for one request at a time. Each claim's sentence is in the
[claim map](README.md#claim-map).

## Deadline and warning lead

### Properties

- SPEC-SESSION-013 and 014: creation and renewal take the idle timeout and warning lead from the request's tenant
  configuration, never from the session. A tenant's change therefore reaches each session at its next renewal, and a
  session not yet renewed keeps what it had.
- Under SPEC-SESSION-013, a renewal moves the deadline earlier when the tenant has lowered its idle timeout by more than
  the time since the last renewal.

### Named examples

The idle timeout and warning lead are those of the request's tenant configuration at the moment shown.

| Step                                                              | Idle timeout | Warning lead | Deadline after   | Warning lead after |
| ----------------------------------------------------------------- | ------------ | ------------ | ---------------- | ------------------ |
| Created at 09:00                                                  | 30           | 5            | 09:30            | 5                  |
| Admitted request at 09:10                                         | 30           | 5            | 09:40            | 5                  |
| Tenant lowers its idle timeout to 10 at 09:12, no request         | 10           | 5            | 09:40            | 5                  |
| Admitted request at 09:15                                         | 10           | 5            | 09:25            | 5                  |
| Tenant sets its warning lead to 0 at 09:16, then request at 09:20 | 10           | 0            | 09:30            | 0                  |
| Request at 09:31, after the deadline                              | 10           | 0            | Unchanged, ended | Unchanged          |

## Which requests change a session

### Properties

- SPEC-SESSION-015: only an admitted request renews, and the renewal is part of its admission. A request that ends
  unauthenticated or forbidden changes no session, nor does a request to a public resource.
- SPEC-SESSION-016: a renewal changes only the admitted request's own session, and a logout ends only its own session.
  No request changes another session, whether of the same user, the same tenant, another tenant or another browser.

### Named examples

| Request                     | Session it carries          | Changes                                    |
| --------------------------- | --------------------------- | ------------------------------------------ |
| Page fetch, admitted        | `s1`, valid, own tenant     | Renews `s1` only                           |
| Action, forbidden           | `s1`, valid, another tenant | Nothing                                    |
| Page fetch, unauthenticated | `s1`, ended                 | Nothing                                    |
| Sign-in callback, public    | `s1`, valid                 | Nothing                                    |
| Logout                      | `s1`, valid                 | Ends `s1`; `s2` of the same user unchanged |
