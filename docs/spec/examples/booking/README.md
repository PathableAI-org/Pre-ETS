# Booking

Members book team rooms for slots. Out of scope: time zones, recurring bookings, room capacity.

This folder is the example spec for `docs/spec`. It uses its own toy domain and cites no Pre-ETS requirement. A real
spec follows the same five files.

## Claim map

| ID            | Claim                                                                                | Shape                     | Serves  | Held by                      |
| ------------- | ------------------------------------------------------------------------------------ | ------------------------- | ------- | ---------------------------- |
| SPEC-BOOK-001 | Two active bookings for one room never overlap                                       | Data, then several actors | example | domain.md, booking.md        |
| SPEC-BOOK-002 | Only a current member of a room's team holds an active booking for it                | Data, then several actors | example | domain.md; removal race open |
| SPEC-BOOK-003 | A slot starts before it ends, lasts at most 4 hours and sits on 15-minute boundaries | Computation               | example | rules.md                     |
| SPEC-BOOK-004 | Cancelling a booking twice has the same effect as cancelling it once                 | Computation               | example | rules.md                     |
| SPEC-BOOK-005 | A request never becomes room-scoped without first being member-checked               | Order                     | example | pipeline.md                  |
| SPEC-BOOK-006 | Every handler accepts evidence that some path from a raw request produces            | Order                     | example | pipeline.md                  |

## Glossary

A real spec keeps these terms in the repository's `GLOSSARY.md`. They stay here because the example is a toy.

- **Slot:** a start time and an end time. The start is included and the end is not.
- **Overlap:** two slots for the same room overlap when each starts before the other ends. Back-to-back slots don't.
- **Active booking:** a booking that has not been cancelled.

## Decisions

- **D1.** The availability check and the insert are one atomic step, which the database enforces (SPEC-BOOK-001).
  Forced by the trace in booking.md: both requests check, both find the slot free, both insert.

## Limits

- Time is whole hours or small integers. The Alloy booking check uses scope 4 with 4-bit integers (-8 to 7) and the
  witness uses scope 3 with the same integers; each check is exhaustive within its scope.
- booking.md is simulated (10,000 runs of up to 20 steps) and model checked with TLC over every reachable state of its
  three requests. Neither result covers more requests or rooms than the model declares.
- The removal race behind SPEC-BOOK-002 is not modeled yet. It is the next behavior model.
