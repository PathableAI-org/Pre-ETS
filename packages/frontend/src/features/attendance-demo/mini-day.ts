import {
  activeEvents,
  classKinds,
  type DemoEvent,
  type DemoState,
  eventLabel,
  exceptions,
  lastEvent,
  type Participant,
  participants,
  pickupKinds,
  record,
  shiftMinutes,
  timeLabel,
  undo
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
  readonly state: DemoState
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

export function lookup(query: string): readonly Participant[] {
  const term = query.trim().toLowerCase()
  return participants.filter((person) => `${person.name} ${person.destinationName}`.toLowerCase().includes(term))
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
