# Session lifetime rules

What creation and renewal set, which requests change a session, what a request gets while the session store cannot
answer, and which idle timeouts and warning leads a tenant may have. [lifetime.md](lifetime.md) checks the claims that
races between containers could break; these hold for one request or one setting at a time. Each claim's sentence is in
the [claim map](README.md#claim-map).

## Deadline and warning lead

### Properties

- SPEC-SESSION-013: creation and every renewal set the deadline to that moment on the shared clock plus the tenant's
  idle timeout at that moment, and the warning lead to the tenant's warning lead at that moment. Neither keeps the
  session's earlier policy, so a tenant's change reaches each session at its next renewal, and sessions not yet renewed
  keep theirs.
- A renewal can move a deadline earlier, when the tenant has lowered its idle timeout; it never moves a deadline that
  has passed, because only an admitted request renews and an ended session is never admitted (SPEC-SESSION-011, 012).
- Disabling the warning, with a warning lead of 0, changes nothing about the deadline.

### Named examples

The tenant's idle timeout and warning lead are those in effect at the moment shown.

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

- SPEC-SESSION-014: only an admitted request renews, and the renewal is part of its admission. A request that ends
  unauthenticated or forbidden, a request to a public resource, and a request the session store cannot answer for
  change no session.
- SPEC-SESSION-015: a renewal changes only the admitted request's own session, and a logout ends only its own session.
  No request changes another session, whether of the same user, the same tenant, another tenant or another browser.
- A logout of a session that is not valid ends nothing and reports no success.

### Named examples

| Request                                          | Session it carries          | Changes                                    |
| ------------------------------------------------ | --------------------------- | ------------------------------------------ |
| Page fetch, admitted                             | `s1`, valid, own tenant     | Renews `s1` only                           |
| Action, forbidden                                | `s1`, valid, another tenant | Nothing                                    |
| Page fetch, unauthenticated                      | `s1`, ended                 | Nothing                                    |
| Sign-in callback, public                         | `s1`, valid                 | Nothing                                    |
| Page fetch while the session store cannot answer | `s1`                        | Nothing                                    |
| Logout                                           | `s1`, valid                 | Ends `s1`; `s2` of the same user unchanged |
| Logout                                           | `s1`, ended                 | Nothing                                    |

## When the session store cannot answer

### Properties

- SPEC-SESSION-018: a request to a protected resource whose session the session store cannot answer for gets HTTP 500,
  whatever its session and resource. It is never admitted, never answered as unauthenticated or forbidden, since the
  session's state is unknown, and never starts sign-in.
- SPEC-SESSION-017: a container never stands in for the session store with what it read earlier, so a request whose
  renewal the store did not answer is not admitted (checked in [lifetime.md](lifetime.md)).
- A logout the session store cannot answer for gets HTTP 500, not success.

### Named examples

| Request while the session store cannot answer  | Answer   |
| ---------------------------------------------- | -------- |
| Page fetch with a session cookie               | HTTP 500 |
| Action with a session cookie                   | HTTP 500 |
| Logout                                         | HTTP 500 |
| Request read before the outage, written during | HTTP 500 |

## Idle timeout and warning lead

### Properties

- SPEC-SESSION-019: a tenant's idle timeout is a whole number of minutes from 5 through 30. An omitted setting gives 30. An explicit value outside that range makes the tenant configuration invalid, and never falls back to 30.
- SPEC-SESSION-020: a tenant's warning lead is 0, which disables the warning, or a whole number of minutes from 1 to one
  less than its idle timeout. An omitted setting gives 5 when the idle timeout is above 5, and 0 at an idle timeout of 5. An explicit value outside that range makes the tenant configuration invalid, and never falls back to the default.

### Named examples

| Idle timeout setting | Warning lead setting | Idle timeout | Warning lead |
| -------------------- | -------------------- | ------------ | ------------ |
| Omitted              | Omitted              | 30           | 5            |
| 5                    | Omitted              | 5            | 0            |
| 6                    | Omitted              | 6            | 5            |
| 30                   | 0                    | 30           | 0            |
| 30                   | 29                   | 30           | 29           |
| 10                   | 10                   | Invalid      | Invalid      |
| 4                    | Omitted              | Invalid      | Invalid      |
| 31                   | Omitted              | Invalid      | Invalid      |
| 7.5                  | Omitted              | Invalid      | Invalid      |
| 30                   | -1                   | Invalid      | Invalid      |
| 5                    | 5                    | Invalid      | Invalid      |
