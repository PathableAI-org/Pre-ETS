# Booking: can two requests for one slot both succeed?

Two requests ask for room A at 9:00, the fewest that can race for one slot, and a third asks for 10:00, so a model
that refused every second booking would fail the observation below. The stored bookings are the state.

```quint examples/booking/booking.qnt +=
module booking {
  type Req = { id: int, room: str, hour: int }
  pure val Requests: Set[Req] = Set(
    { id: 1, room: "A", hour: 9 },
    { id: 2, room: "A", hour: 9 },
    { id: 3, room: "A", hour: 10 },
  )

  var booked: Set[Req]

  action init = booked' = Set()
```

D1: checking the slot and storing the booking is one step. A first draft with two steps, `check` then `insert`, lets
both requests check, both find 9:00 free and both insert, which breaks SPEC-BOOK-001. That trace forced D1.

```quint examples/booking/booking.qnt +=
  action book(r: Req): bool = all {
    not(booked.exists(b => b.room == r.room and b.hour == r.hour)),
    booked' = booked.union(Set(r)),
  }

  action cancel(r: Req): bool = all {
    booked.contains(r),
    booked' = booked.exclude(Set(r)),
  }

  action step = {
    nondet r = Requests.oneOf()
    any { book(r), cancel(r) }
  }
```

SPEC-BOOK-001 as an invariant, and an observation: some trace reaches two stored bookings, so the invariant is not
passing over empty states only. `quint run` reports how many traces reached each observation.

```quint examples/booking/booking.qnt +=
  // SPEC-BOOK-001
  invariant noDoubleBooking = booked.forall(a => booked.forall(b =>
    (a.id != b.id and a.room == b.room) implies a.hour != b.hour))

  // SPEC-BOOK-001: the outcome the invariant depends on, two bookings for one room are stored at once.
  observation twoBooked = booked.size() == 2
}
```
