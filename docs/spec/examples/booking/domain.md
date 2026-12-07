---
title: Booking domain
---

# Booking: what is stored, and what must follow

Users belong to teams, rooms belong to one team, and a booking holds a room for a slot.

```alloy
sig User {}
sig Team { members: set User, admins: set User }
sig Room { team: one Team }
sig Booking { room: one Room, holder: one User, start: one Int, end: one Int }
```

The stored data enforces these facts. Each one becomes a database constraint.

```alloy
fact adminsAreMembers { all t: Team | t.admins in t.members }
fact slotsAreValid { all b: Booking | b.start < b.end }
-- SPEC-BOOK-002
fact holdersAreMembers { all b: Booking | b.holder in b.room.team.members }
```

Two bookings overlap when they share a room and each starts before the other ends. Without `roomExclusion`, Alloy
finds two overlapping bookings at once: nothing else stops them. The fact means the database must enforce it.

```alloy
pred overlap[a, b: Booking] { a.room = b.room and a.start < b.end and b.start < a.end }

-- SPEC-BOOK-001
fact roomExclusion { no disj a, b: Booking | overlap[a, b] }
-- SPEC-BOOK-001
assert noDoubleBooking { no disj a, b: Booking | overlap[a, b] }
-- SPEC-BOOK-001
check noDoubleBooking for 4
```

Witness: one user can hold bookings in two teams, which the plan expects.

```alloy
-- SPEC-BOOK-002
run twoTeams { some u: User, disj b1, b2: Booking |
  b1.holder = u and b2.holder = u and b1.room.team != b2.room.team } for 3
```
