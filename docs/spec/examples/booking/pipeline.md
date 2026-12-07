---
title: Booking request pipeline
---

# Request pipeline: which evidence each stage needs and gives

An ordering rule is stated as evidence: scoping a request to a room needs something only the member check gives.

| Stage           | Needs         | Gives         |
| --------------- | ------------- | ------------- |
| Check member    | Raw request   | MemberChecked |
| Scope to room   | MemberChecked | RoomScoped    |
| Verify calendar | Raw request   | CalendarFeed  |

| Handler             | Accepts      |
| ------------------- | ------------ |
| List bookings, Book | RoomScoped   |
| Calendar import     | CalendarFeed |

- **SPEC-BOOK-005:** a request never becomes room-scoped without first being member-checked.
- **SPEC-BOOK-006:** every handler accepts evidence that some path from a raw request produces.

The model is the table, with the order claims as assertions over the transitive closure of `needs` to `gives`.

```alloy
abstract sig Evidence {}
one sig Raw, MemberChecked, RoomScoped, CalendarFeed extends Evidence {}

abstract sig Stage { needs: one Evidence, gives: one Evidence }
one sig CheckMember extends Stage {} { needs = Raw and gives = MemberChecked }
one sig ScopeToRoom extends Stage {} { needs = MemberChecked and gives = RoomScoped }
one sig VerifyCalendar extends Stage {} { needs = Raw and gives = CalendarFeed }

abstract sig Handler { accepts: one Evidence }
one sig ListBookings, Book extends Handler {} { accepts = RoomScoped }
one sig CalendarImport extends Handler {} { accepts = CalendarFeed }

fun flow: Evidence -> Evidence { ~needs.gives }
```

No path from `Raw` to `RoomScoped` avoids `MemberChecked`.

```alloy
-- SPEC-BOOK-005
assert memberBeforeRoom { RoomScoped not in Raw.^(flow - (Evidence -> MemberChecked)) }
-- SPEC-BOOK-005
check memberBeforeRoom

-- SPEC-BOOK-006
assert handlersReachable { all h: Handler | h.accepts in Raw.^flow }
-- SPEC-BOOK-006
check handlersReachable
```

Witness: the pipeline does reach room-scoped evidence, so the order claim is not true of an empty flow.

```alloy
-- SPEC-BOOK-005
run roomReachable { RoomScoped in Raw.^flow }
```
