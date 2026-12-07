---
title: Booking request pipeline
---

# Request pipeline: which evidence each stage needs and gives

An ordering rule is stated as evidence: tenant resolution needs something only authentication gives.

| Stage            | Needs         | Gives          |
| ---------------- | ------------- | -------------- |
| Authenticate     | Raw request   | Authenticated  |
| Resolve tenant   | Authenticated | Tenant-scoped  |
| Verify signature | Raw request   | Signed webhook |

| Handler             | Accepts        |
| ------------------- | -------------- |
| List bookings, Book | Tenant-scoped  |
| Payment webhook     | Signed webhook |

- **SPEC-PIPE-001:** a request never becomes tenant-scoped without first being authenticated.
- **SPEC-PIPE-002:** every handler accepts evidence that some path from a raw request produces.

The model is the table, with the order claims as assertions over the transitive closure of `needs` to `gives`.

```alloy
abstract sig Evidence {}
one sig Raw, Authenticated, TenantScoped, SignedWebhook extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig Authenticate extends Stage {} { needs = Raw and gives = Authenticated }
one sig ResolveTenant extends Stage {} { needs = Authenticated and gives = TenantScoped }
one sig VerifySignature extends Stage {} { needs = Raw and gives = SignedWebhook }

abstract sig Handler { accepts: one Evidence }
one sig ListBookings, Book extends Handler {} { accepts = TenantScoped }
one sig PaymentWebhook extends Handler {} { accepts = SignedWebhook }

fun flow: Evidence -> Evidence { ~needs.gives }
```

No path from `Raw` to `TenantScoped` avoids `Authenticated`.

```alloy
-- SPEC-PIPE-001
assert authBeforeTenant { TenantScoped not in Raw.^(flow - (Evidence -> Authenticated)) }
-- SPEC-PIPE-001
check authBeforeTenant

-- SPEC-PIPE-002
assert handlersReachable { all h: Handler | h.accepts in Raw.^flow }
-- SPEC-PIPE-002
check handlersReachable
```

Witness: the pipeline does reach tenant-scoped evidence, so the order claim is not true of an empty flow.

```alloy
-- SPEC-PIPE-001
run tenantReachable { TenantScoped in Raw.^flow }
```
