---
title: Booking domain
---

# Booking: what is stored, and what must follow

Users belong to teams, rooms belong to one team, and a booking holds a room for a slot.

```alloy
sig User {}
sig Team { members: set User, admins: set User }
sig Room { team: one Team }
sig Booking { room: one Room, holder: one User, start: one Int, end: one Int, hours: set Int }
```

The stored data enforces these facts. Each one becomes a database constraint.

```alloy
fact adminsAreMembers { all t: Team | t.admins in t.members }
fact slotsAreValid { all b: Booking | b.start < b.end }
-- SPEC-BOOK-002
fact holdersAreMembers { all b: Booking | b.holder in b.room.team.members }
```

A booking stores the hours it holds, one per hour of its slot. The database keeps a unique (room, hour) constraint,
which `oneBookingPerRoomHour` states. That is a lower-level rule than the claim: it never mentions slots or overlap.

```alloy
fact hoursSpanSlot { all b: Booking | b.hours = { h: Int | b.start <= h and h < b.end } }
-- SPEC-BOOK-001
fact oneBookingPerRoomHour { no disj a, b: Booking | a.room = b.room and some a.hours & b.hours }
```

Two bookings overlap when they share a room and each starts before the other ends. SPEC-BOOK-001 says no two bookings
overlap. The assertion is derived, not restated: it follows from the two facts above, and Alloy checks the derivation.
Without `oneBookingPerRoomHour`, Alloy finds two overlapping bookings at once, so the database must enforce it.

```alloy
pred overlap[a, b: Booking] { a.room = b.room and a.start < b.end and b.start < a.end }

-- SPEC-BOOK-001
assert noDoubleBooking { no disj a, b: Booking | overlap[a, b] }
-- SPEC-BOOK-001
check noDoubleBooking for 4 but 4 Int
```

Witness: one user can hold bookings in two teams, which the plan expects.

```alloy
-- SPEC-BOOK-002
run twoTeams { some u: User, disj b1, b2: Booking |
  b1.holder = u and b2.holder = u and b1.room.team != b2.room.team } for 3 but 4 Int
```
