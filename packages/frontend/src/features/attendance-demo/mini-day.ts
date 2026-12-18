import type { SheetParticipant } from "./sheet-roster.ts"

import {
  activeEvents,
  classes,
  classKinds,
  demoEndMinute,
  type DemoEvent,
  type DemoState,
  eventLabel,
  exceptions,
  initialState,
  lastEvent,
  type Participant,
  participants,
  pickupKinds,
  record,
  routes,
  shiftMinutes,
  timeLabel,
  undo,
  worksites
} from "./model.ts"

const driver = "Terry · Driver"
const coach = "Jordan · Job coach"
const instructor = "Alex · Instructor"
const staff = {
  building_arrived: "Renee · Front desk",
  cancelled: driver,
  class_absent: instructor,
  class_excused: instructor,
  class_late: instructor,
  class_present: instructor,
  coach_confirmed: coach,
  exception_note: coach,
  mobility_checkpoint: "Casey · Mobility",
  no_show: driver,
  pickup: driver,
  route_arrived: driver,
  route_started: driver,
  running_late: driver,
  shift_started: coach,
  shift_stopped: coach,
  work_absent: coach,
  work_late: coach,
  worksite_arrived: coach
}

export interface Day {
  readonly apply: (change: (state: DemoState) => DemoState, message: string) => void
  readonly open: (view: View, person?: Participant) => void
  readonly roster: Roster
  readonly state: DemoState
}

export interface Roster {
  readonly classes: readonly string[]
  readonly endMinute: number
  readonly firstRoute: string
  readonly initial: DemoState
  readonly people: readonly Participant[]
  readonly routes: readonly string[]
  readonly worksites: readonly string[]
}

export const sampleRoster: Roster = {
  classes,
  endMinute: demoEndMinute,
  firstRoute: routes[1],
  initial: initialState,
  people: participants,
  routes,
  worksites
}
export type Mark = keyof typeof staff
export interface Row {
  readonly day: Day
  readonly person: Participant
}

export type View = "Check-in" | "Overview" | "Transportation"

export const arrivalKinds = ["building_arrived", "worksite_arrived"] as const
export const confirmedKinds = ["class_present", "class_late", "coach_confirmed"] as const
export const rideKinds = [...pickupKinds, "route_arrived"] as const
export const workSteps = ["worksite_arrived", "coach_confirmed", "shift_started", "shift_stopped"] as const
const attendanceKinds = [...classKinds, "work_absent", "coach_confirmed", "shift_started", "shift_stopped"] as const

export function busStarted(state: DemoState, routeId: string): boolean {
  return activeEvents(state).some((e) => e.kind === "route_started" && e.routeId === routeId)
}

export function changeMark({ day, person }: Row, kind: Mark, detail?: string): void {
  day.apply(
    (state) => record(state, { detail, kind, participantId: person.id, staff: staff[kind] }),
    `${person.name} · ${eventLabel(kind)}`
  )
}

export function correctMark({ day, person }: Row, entry: DemoEvent): void {
  day.apply((state) => undo(state, entry.id, entry.staff), `${person.name} · Undid ${eventLabel(entry.kind)}`)
}

export function groupMark(
  day: Day,
  people: readonly Participant[],
  kind: "building_arrived" | "class_present" | "route_arrived",
  detail: string
): void {
  day.apply((state) =>
    people.reduce((current, person) => record(current, {
      detail,
      kind,
      participantId: person.id,
      staff: staff[kind]
    }), state), `${eventLabel(kind)} · ${String(people.length)} recorded`)
}

export function importedRoster(rows: readonly SheetParticipant[]): Roster {
  // The shared demo uses numeric keys. Allocate them in ID order, not file order.
  const codes = rows.map((person) => person.code.toUpperCase()).sort()
  const people = rows.map((person) => ({
    ...person,
    id: codes.indexOf(person.code.toUpperCase()) + 1,
    name: rows.some((other) => other !== person && other.name.toLowerCase() === person.name.toLowerCase())
      ? `${person.name} · ${person.code}` :
      person.name
  }))
  const routeNames = [...new Set(people.flatMap((p) => p.routeId ? [p.routeId] : []))]
  const venues = (kind: Participant["destination"]) => [
    ...new Set(people.filter((p) => p.destination === kind).map((p) => p.destinationName))
  ]
  const minute = Math.min(...people.map((p) => p.routeId ? p.pickupMinute : p.expectedMinute))
  const last = Math.max(...people.map((p) => p.scheduledMinute + (p.destination === "work" ? shiftMinutes : 0)))
  const events = people.map((person, index) => ({
    detail: `${person.code} · ${
      person.routeId ? `${person.routeId} pickup ${timeLabel(person.pickupMinute)}` : "Independent travel"
    } → ${person.destinationName} at ${timeLabel(person.scheduledMinute)}`,
    id: index + 1,
    kind: "scheduled" as const,
    minute,
    participantId: person.id,
    staff: "Jamie · Coordinator"
  }))
  return {
    classes: venues("class"),
    endMinute: Math.min(1439, last + 30),
    firstRoute: routeNames[0] ?? "",
    initial: { events, minute, nextId: events.length + 1 },
    people,
    routes: routeNames,
    worksites: venues("work")
  }
}

export function lookup(roster: Roster, query: string): readonly Participant[] {
  const term = query.trim().toLowerCase()
  return roster.people.filter((person) => `${person.name} ${person.destinationName}`.toLowerCase().includes(term))
}

export function scheduleLabel(person: Participant): string {
  const start = timeLabel(person.scheduledMinute)
  return person.destination === "work" ? `${start} – ${timeLabel(person.scheduledMinute + shiftMinutes)}` : start
}

export function startRoute(day: Day, routeId: string): void {
  day.apply((state) => record(state, { kind: "route_started", routeId, staff: driver }), `${routeId} started`)
}

export function stopFor(person: Participant): string {
  return person.destination === "class" ? "CVR building" : person.destinationName
}

export function warnings(state: DemoState, person: Participant): readonly string[] {
  const issues = exceptions(state, person)
  const last = lastEvent(state, person.id, [...attendanceKinds, "cancelled"])
  if (last?.kind === "shift_started" && state.minute >= person.scheduledMinute + shiftMinutes) {
    return [...issues, "Shift end not recorded"]
  }
  return issues
}
