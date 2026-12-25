export interface DemoEvent {
  readonly detail?: string | undefined
  readonly id: number
  readonly kind: EventKind
  readonly minute: number
  readonly participantId?: number | undefined
  readonly revertsId?: number | undefined
  readonly routeId?: string | undefined
  readonly staff: string
}

export interface DemoState {
  readonly events: readonly DemoEvent[]
  readonly minute: number
  readonly nextId: number
}

export type EventKind =
  | "building_arrived" |
  "cancelled" |
  "class_absent" |
  "class_excused" |
  "class_late" |
  "class_present" |
  "coach_confirmed"
  | "correction" |
  "exception_note" |
  "mobility_checkpoint"
  | "no_show" |
  "pickup" |
  "route_arrived" |
  "route_started"
  | "running_late" |
  "scheduled" |
  "shift_started" |
  "shift_stopped" |
  "work_absent" |
  "work_late" |
  "worksite_arrived"

export interface Participant {
  readonly destination: "class" | "work"
  readonly destinationId: string
  readonly destinationName: string
  readonly expectedMinute: number
  readonly id: number
  readonly mobility: boolean
  readonly name: string
  readonly pickupMinute: number
  readonly routeId?: string | undefined
  readonly scheduledMinute: number
}

export const routes = ["East Loop", "West Loop"] as const
export const classes = ["Skills Lab", "Career Workshop", "Digital Skills"] as const
export const worksites = ["Northside Market", "Cedar Packaging"] as const

const [east, west] = routes
const [skills, career, digital] = classes
const [market, cedar] = worksites
const starts = { [career]: 525, [cedar]: 585, [digital]: 585, [market]: 510, [skills]: 510 }
export const shiftMinutes = 240
export const demoEndMinute = Math.max(...worksites.map((site) => starts[site])) + shiftMinutes
// Explicit stops allow the presenter to start West Loop while the early group is in session.
const schedule = [
  ["Maya Chen", east, 465, skills],
  ["Andre Rivera", east, 470, career],
  ["Nia Patel", undefined, 0, career],
  ["Eli Brooks", east, 470, skills],
  ["Sofia Martinez", east, 480, market],
  ["Marcus Lee", east, 475, career],
  ["Ava Johnson", east, 480, skills],
  ["Owen Williams", east, 475, career],
  ["Zara Ahmed", west, 540, cedar],
  ["Leo Thompson", undefined, 0, digital],
  ["Grace Kim", west, 545, digital],
  ["Isaiah Davis", west, 550, digital],
  ["Amara Wilson", east, 485, skills],
  ["Noah Brown", west, 555, cedar],
  ["Lena Garcia", undefined, 0, market],
  ["Theo Morgan", undefined, 0, skills],
  ["Ivy Jackson", west, 550, digital],
  ["Samir Khan", west, 560, cedar],
  ["Chloe Robinson", east, 485, market],
  ["Jalen Price", undefined, 0, cedar]
] as const

export const participants: readonly Participant[] = schedule.map(
  ([name, routeId, pickupMinute, destinationId], index) => {
    const destination = classes.some((item) => item === destinationId) ? "class" : "work"
    return {
      destination,
      destinationId,
      destinationName: destinationId,
      expectedMinute: starts[destinationId] - 10,
      id: index + 1,
      mobility: [5, 9, 11, 17].includes(index),
      name,
      pickupMinute,
      routeId,
      scheduledMinute: starts[destinationId]
    }
  }
)

const initialActions: readonly Omit<DemoEvent, "id">[] = [
  { kind: "route_started", minute: 455, routeId: "East Loop", staff: "Terry · Driver" },
  { kind: "pickup", minute: 468, participantId: 1, staff: "Terry · Driver" },
  { kind: "route_arrived", minute: 495, participantId: 1, staff: "Terry · Driver" },
  { kind: "building_arrived", minute: 498, participantId: 1, staff: "Renee · Front desk" },
  { kind: "class_present", minute: 510, participantId: 1, staff: "Alex · Instructor" },
  { kind: "no_show", minute: 485, participantId: 2, staff: "Morgan · Driver" },
  {
    detail: "Arrived independently",
    kind: "building_arrived",
    minute: 505,
    participantId: 3,
    staff: "Renee · Front desk"
  },
  { kind: "pickup", minute: 470, participantId: 4, staff: "Morgan · Driver" },
  { kind: "route_arrived", minute: 495, participantId: 4, staff: "Morgan · Driver" },
  { kind: "building_arrived", minute: 500, participantId: 4, staff: "Renee · Front desk" },
  { kind: "pickup", minute: 480, participantId: 5, staff: "Terry · Driver" },
  { kind: "route_arrived", minute: 525, participantId: 5, staff: "Terry · Driver" },
  { kind: "worksite_arrived", minute: 530, participantId: 5, staff: "Jordan · Job coach" },
  { kind: "work_late", minute: 535, participantId: 5, staff: "Jordan · Job coach" },
  { kind: "coach_confirmed", minute: 538, participantId: 5, staff: "Jordan · Job coach" },
  { kind: "pickup", minute: 475, participantId: 6, staff: "Terry · Driver" },
  { kind: "route_arrived", minute: 495, participantId: 6, staff: "Terry · Driver" },
  { kind: "building_arrived", minute: 515, participantId: 6, staff: "Renee · Front desk" },
  {
    detail: "Entrance to class",
    kind: "mobility_checkpoint",
    minute: 520,
    participantId: 6,
    staff: "Casey · Mobility"
  },
  { kind: "cancelled", minute: 462, participantId: 7, staff: "Terry · Driver" },
  { kind: "pickup", minute: 475, participantId: 8, staff: "Morgan · Driver" },
  { kind: "pickup", minute: 485, participantId: 13, staff: "Terry · Driver" },
  { kind: "route_arrived", minute: 495, participantId: 13, staff: "Terry · Driver" },
  {
    detail: "Arrived independently",
    kind: "worksite_arrived",
    minute: 509,
    participantId: 15,
    staff: "Jordan · Job coach"
  },
  { kind: "work_absent", minute: 535, participantId: 19, staff: "Jordan · Job coach" }
]

export const initialState: DemoState = {
  events: [
    ...participants.map((person) => ({
      detail: `${
        person.routeId ? `Pickup ${timeLabel(person.pickupMinute)} · ${person.routeId}` : "Independent travel"
      } → ${person.destinationName} at ${timeLabel(person.scheduledMinute)}`,
      id: person.id,
      kind: "scheduled" as const,
      minute: 435,
      participantId: person.id,
      staff: "Jamie · Coordinator"
    })),
    ...initialActions.map((event, index) => ({ ...event, id: participants.length + 1 + index }))
  ],
  minute: 540,
  nextId: participants.length + 1 + initialActions.length
}

export function activeEvents(state: DemoState): readonly DemoEvent[] {
  const reversed = new Set(state.events.flatMap((event) => event.revertsId === undefined ? [] : [event.revertsId]))
  return state.events.filter((event) => event.kind !== "correction" && !reversed.has(event.id))
}

export function hasEvent(state: DemoState, participantId: number, kind: EventKind): boolean {
  return eventsFor(state, participantId).some((event) => event.kind === kind)
}

export function lastEvent(
  state: DemoState,
  participantId: number | undefined,
  kinds: readonly EventKind[]
): DemoEvent | undefined {
  return [...eventsFor(state, participantId)].reverse().find((event) => kinds.includes(event.kind))
}

function eventsFor(state: DemoState, participantId: number | undefined): readonly DemoEvent[] {
  return activeEvents(state).filter((event) => event.participantId === participantId)
}

export const pickupKinds: readonly EventKind[] = ["pickup", "no_show", "running_late", "cancelled"]
export const classKinds: readonly EventKind[] = ["class_present", "class_late", "class_absent", "class_excused"]
const workKinds: readonly EventKind[] = ["work_absent", "work_late"]

export function arrivalStatus(state: DemoState, person: Participant): string {
  const location = [
    { kind: "building_arrived", label: "At building" },
    { kind: "worksite_arrived", label: "At worksite" },
    { kind: "route_arrived", label: "Vehicle arrived · awaiting confirmation" },
    { kind: "pickup", label: "In transit" }
  ] as const
  return location.find(({ kind }) => hasEvent(state, person.id, kind))?.label ?? "Not confirmed"
}

export function attendanceStatus(state: DemoState, person: Participant): string {
  const event = lastEvent(
    state,
    person.id,
    person.destination === "class" ? classKinds : ["coach_confirmed", "shift_started", "shift_stopped", "work_absent"]
  )
  if (event) return eventLabel(event.kind)
  return hasEvent(state, person.id, "cancelled") ? "Cancelled" : "Awaiting destination check-in"
}

const followUpRules: readonly { label: string; matches: (state: DemoState, person: Participant) => boolean }[] = [
  {
    label: "Missed scheduled pickup",
    matches: (state, person) => lastEvent(state, person.id, pickupKinds)?.kind === "no_show"
  },
  {
    label: "Ride running late",
    matches: (state, person) => lastEvent(state, person.id, pickupKinds)?.kind === "running_late"
  },
  {
    label: "Picked up; arrival not confirmed",
    matches: (state, person) => arrivalStatus(state, person) === "In transit" && state.minute > person.expectedMinute
  },
  {
    label: "Drop-off recorded; arrival not verified",
    matches: (state, person) => arrivalStatus(state, person) === "Vehicle arrived · awaiting confirmation"
  },
  {
    label: "Arrived without recorded drop-off",
    matches: (state, person) =>
      Boolean(person.routeId) && !hasEvent(state, person.id, "route_arrived") &&
      ["At building", "At worksite"].includes(arrivalStatus(state, person))
  },
  {
    label: "Independent arrival overdue",
    matches: (state, person) =>
      !person.routeId && state.minute > person.expectedMinute && arrivalStatus(state, person) === "Not confirmed"
  },
  {
    label: "Class attendance without building confirmation",
    matches: (state, person) =>
      Boolean(lastEvent(state, person.id, ["class_present", "class_late"])) &&
      !hasEvent(state, person.id, "building_arrived")
  },
  {
    label: "At building; class check-in outstanding",
    matches: (state, person) =>
      person.destination === "class" && hasEvent(state, person.id, "building_arrived") &&
      !lastEvent(state, person.id, classKinds) && state.minute > person.scheduledMinute
  },
  {
    label: "At worksite; coach confirmation outstanding",
    matches: (state, person) =>
      person.destination === "work" && hasEvent(state, person.id, "worksite_arrived") &&
      !hasEvent(state, person.id, "coach_confirmed") && state.minute > person.scheduledMinute
  },
  {
    label: "Pickup overdue",
    matches: (state, person) =>
      Boolean(person.routeId) && !lastEvent(state, person.id, pickupKinds) &&
      !(["building_arrived", "worksite_arrived"] as const).some((kind) => hasEvent(state, person.id, kind)) &&
      state.minute > person.pickupMinute + 15
  }
]

export function exceptions(state: DemoState, person: Participant): readonly string[] {
  if (lastEvent(state, person.id, ["cancelled", "class_excused"])) return []
  if (lastEvent(state, person.id, ["class_absent", "work_absent"])) return ["Absent · follow up"]
  return followUpRules.filter(({ matches }) => matches(state, person)).map(({ label }) => label)
}

export function record(state: DemoState, event: Omit<DemoEvent, "id" | "minute">): DemoState {
  if (event.kind === "shift_stopped" && !lastEvent(state, event.participantId, ["shift_started"])) return state
  const prior = eventsFor(state, event.participantId).find((entry) =>
    entry.routeId === event.routeId && statusKinds(event.kind).includes(entry.kind)
  )
  if (prior?.kind === event.kind) return state
  const base = prior ? undo(state, prior.id, event.staff) : state
  return {
    ...base,
    events: [...base.events, { ...event, id: base.nextId, minute: base.minute }],
    nextId: base.nextId + 1
  }
}

export function timeLabel(minute: number): string {
  const hour = Math.floor(minute / 60)
  return `${String(hour % 12 || 12)}:${String(minute % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`
}

export function transportStatus(state: DemoState, person: Participant): string {
  if (!person.routeId) return "Independent"
  if (hasEvent(state, person.id, "route_arrived")) return "Dropped off"
  const last = lastEvent(state, person.id, pickupKinds)
  return last ? eventLabel(last.kind) : "Expected"
}

export function undo(state: DemoState, eventId: number, staff: string): DemoState {
  const target = activeEvents(state).find((event) => event.id === eventId && event.kind !== "scheduled")
  if (!target) return state
  return {
    ...state,
    events: [...state.events, {
      detail: `Undid ${eventLabel(target.kind)}`,
      id: state.nextId,
      kind: "correction",
      minute: state.minute,
      participantId: target.participantId,
      revertsId: eventId,
      routeId: target.routeId,
      staff
    }],
    nextId: state.nextId + 1
  }
}

function statusKinds(kind: EventKind): readonly EventKind[] {
  if (kind === "exception_note") return []
  return [pickupKinds, classKinds, workKinds].find((kinds) => kinds.includes(kind)) ?? [kind]
}

export const eventLabel = (kind: EventKind): string =>
  ({
    building_arrived: "Arrived at building",
    cancelled: "Cancelled",
    class_absent: "Absent from class",
    class_excused: "Excused from class",
    class_late: "Late to class",
    class_present: "Present in class",
    coach_confirmed: "Confirmed by job coach",
    correction: "Correction",
    exception_note: "Attendance note",
    mobility_checkpoint: "Mobility checkpoint",
    no_show: "No show",
    pickup: "Picked up",
    route_arrived: "Transportation arrived",
    route_started: "Route started",
    running_late: "Running late",
    scheduled: "Scheduled",
    shift_started: "Shift started",
    shift_stopped: "Shift stopped",
    work_absent: "Absent from work",
    work_late: "Late to work",
    worksite_arrived: "Arrived at worksite"
  })[kind]
