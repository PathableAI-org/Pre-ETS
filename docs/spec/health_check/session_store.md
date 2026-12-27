---
title: The session store as an external service
---

# The session store: when it has answered a health check

What the session store defines to be checked, as the
[health check pipeline](pipeline.md#what-an-external-service-defines) asks of every external service. It takes as given
the session store address and, when one is set, the session store password, from whoever runs the health check, and gives the
service with its harmless request, what it accepts and its error conditions.

```alloy
module health_check/session_store
open health_check/pipeline

one sig SessionStoreService extends ExternalService {}

-- SPEC-START-019
run theSessionStoreCanFailAHealthCheck {
  some failures: ExternalService -> Failure | not healthCheckPasses[SessionStoreService, failures]
} for 1
```

SPEC-START-019 uses these rules, and each error condition is a failure the check ends with (SPEC-HEALTH-001):

- **Harmless request.** It only reads. It never writes, changes or removes the record of a session or a sign-in
  transaction, because containers of another deployment can keep their sessions in the same store, and no step of a
  deployment touches them (PREETS-OPS-013 AC3). It is made at the session store address, with the session store password
  when one is given.
- **What it accepts.** The store answers the read. The check knows only what the store replies, so a store that accepts a
  password it does not ask for has answered.
- **Error conditions.** The store has not answered when any of the following is true:
  - no connection to it can be made, or it cannot be verified as the store its address names;
  - it refuses the password, one that it does not ask for included, because a service that refuses the container's own
    credentials has not answered (PREETS-OPS-006);
  - it asks for a password and none is set;
  - it replies with an error, or with something that cannot be read;
  - it gives no answer in time.

## Limits

- **Rules, not models.** The harmless request, what the store accepts and its error conditions are reviewed and not
  tool-checked, for tests of the code to derive from.
