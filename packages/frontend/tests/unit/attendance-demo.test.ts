import { describe, expect, it } from "vitest"

import {
  activeEvents,
  arrivalStatus,
  attendanceStatus,
  exceptions,
  hasEvent,
  initialState,
  lastEvent,
  participants,
  record,
  transportStatus,
  undo
} from "../../src/features/attendance-demo/model.ts"

function personAt(index: number) {
  const person = participants[index]
  if (!person) throw new Error(`Missing demo participant at index ${String(index)}`)
  return person
}

describe("fictional CVR attendance journey", () => {
  it("starts the second route separately and ignores repeated starts", () => {
    const start = { kind: "route_started", routeId: "West Loop", staff: "Terry · Driver" } as const
    const both = record(initialState, start)
    expect(activeEvents(both).filter((entry) => entry.kind === "route_started").map((entry) => entry.routeId))
      .toEqual(["East Loop", "West Loop"])
    expect(record(both, start)).toBe(both)
  })

  it("clears the missing arrival flag only after the handoff, then tracks the class separately", () => {
    const person = personAt(7)
    const passenger = { participantId: person.id, staff: "Terry · Driver" }
    const stop = record(initialState, { ...passenger, kind: "route_arrived" })
    expect(transportStatus(stop, person)).toBe("Dropped off")
    expect(exceptions(stop, person)).toEqual(["Drop-off recorded; arrival not verified"])
    const desk = record(stop, { kind: "building_arrived", participantId: person.id, staff: "Renee · Front desk" })
    expect(exceptions(desk, person)).toEqual(["At building; class check-in outstanding"])
    const inClass = record(desk, { kind: "class_late", participantId: person.id, staff: "Alex · Instructor" })
    expect(exceptions(inClass, person)).toEqual([])
    expect(attendanceStatus(inClass, person)).toBe("Late to class")
  })

  it("keeps independent travel, mobility, coach confirmation, and shift start distinct", () => {
    const person = personAt(19)
    const coach = { participantId: person.id, staff: "Jordan · Job coach" }
    const arrived = record(initialState, { ...coach, kind: "worksite_arrived" })
    expect(transportStatus(arrived, person)).toBe("Independent")
    expect(attendanceStatus(arrived, person)).toBe("Awaiting destination check-in")
    const confirmed = record(arrived, { ...coach, kind: "coach_confirmed" })
    expect(attendanceStatus(confirmed, person)).toBe("Confirmed by job coach")
    expect(hasEvent(confirmed, person.id, "shift_started")).toBe(false)
    const started = record(confirmed, { ...coach, kind: "shift_started" })
    expect(attendanceStatus(started, person)).toBe("Shift started")
    expect(hasEvent(started, person.id, "pickup")).toBe(false)
    expect(hasEvent(initialState, 6, "mobility_checkpoint")).toBe(true)
    expect(attendanceStatus(initialState, personAt(5))).toBe("Awaiting destination check-in")
  })

  it("keeps 20 stable fictional participants and distinct checkpoints", () => {
    expect(participants).toHaveLength(20)
    expect(new Set(participants.map((person) => person.id)).size).toBe(20)
    expect(hasEvent(initialState, 1, "pickup")).toBe(true)
    expect(hasEvent(initialState, 1, "building_arrived")).toBe(true)
    expect(hasEvent(initialState, 1, "class_present")).toBe(true)
    expect(exceptions(initialState, personAt(7))).toContain("Picked up; arrival not confirmed")
  })

  it("does not infer building or class attendance from a recorded pickup", () => {
    const person = personAt(10)
    const picked = record(initialState, { kind: "pickup", participantId: person.id, staff: "Terry · Driver" })
    expect(hasEvent(picked, person.id, "pickup")).toBe(true)
    expect(arrivalStatus(picked, person)).toBe("In transit")
    expect(attendanceStatus(picked, person)).toBe("Awaiting destination check-in")
    expect(hasEvent(picked, person.id, "building_arrived")).toBe(false)
  })

  it("lets independent travel skip pickup and correct a mistaken check-in with an attributable event", () => {
    const person = personAt(2)
    expect(person.routeId).toBeUndefined()
    const present = record(initialState, {
      kind: "class_present",
      participantId: person.id,
      staff: "Alex · Instructor"
    })
    const marked = lastEvent(present, person.id, ["class_present"])
    expect(marked).toBeDefined()
    const corrected = undo(present, marked?.id ?? -1, "Alex · Instructor")
    expect(attendanceStatus(corrected, person)).toBe("Awaiting destination check-in")
    expect(corrected.events.at(-1)).toMatchObject({
      kind: "correction",
      participantId: person.id,
      revertsId: marked?.id
    })
    expect(activeEvents(corrected).some((event) => event.id === marked?.id)).toBe(false)
    expect(hasEvent(corrected, person.id, "pickup")).toBe(false)
  })

  it("marks an overdue pickup for follow-up without calling the participant absent", () => {
    const person = personAt(10)
    const earlier = { ...initialState, minute: person.pickupMinute }
    const later = { ...earlier, minute: person.pickupMinute + 20 }
    expect(exceptions(earlier, person)).not.toContain("Pickup overdue")
    expect(exceptions(later, person)).toContain("Pickup overdue")
    expect(attendanceStatus(later, person)).toBe("Awaiting destination check-in")
  })

  it("replaces a pickup no-show when corrected without duplicating the active status", () => {
    const corrected = record(initialState, { kind: "pickup", participantId: 2, staff: "Morgan · Driver" })
    expect(lastEvent(corrected, 2, ["pickup", "no_show"])?.kind).toBe("pickup")
    expect(activeEvents(corrected).some((event) => event.participantId === 2 && event.kind === "no_show")).toBe(false)
    expect(exceptions(corrected, personAt(1))).not.toContain("Missed scheduled pickup")
  })
})
