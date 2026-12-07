# Booking rules

## Properties

- SPEC-BOOK-003: a slot is valid only if it starts before it ends, lasts at most 4 hours and both times are on
  15-minute boundaries.
- Overlap is symmetric: if A overlaps B, then B overlaps A.
- Every valid slot overlaps itself. Back-to-back slots never overlap.
- SPEC-BOOK-004: cancelling an already cancelled booking changes nothing and succeeds.

## Named examples

| Slot           | Valid? | Why                         |
| -------------- | ------ | --------------------------- |
| 09:00 to 09:00 | No     | Zero length                 |
| 09:00 to 13:00 | Yes    | Exactly 4 hours is allowed  |
| 09:00 to 13:15 | No     | Over 4 hours                |
| 09:10 to 10:00 | No     | Not on a 15-minute boundary |
