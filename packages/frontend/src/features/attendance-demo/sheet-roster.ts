import { type Participant, shiftMinutes } from "./model.ts"

export interface Review {
  readonly errors: ReadonlyMap<number, string>
  readonly people: readonly SheetParticipant[]
}

export interface SheetParticipant extends Participant {
  readonly code: string
}

export const headers = [
  "Participant ID",
  "Name",
  "Travel",
  "Route",
  "Pickup time",
  "Type",
  "Destination",
  "Start time",
  "Mobility"
] as const
export type Column = typeof headers[number]
export interface DraftRow {
  readonly row: number
  readonly suggested: readonly Column[]
  readonly values: Values
}
export type Values = Record<Column, string>
type Field = (column: Column) => string

export const template = [
  headers,
  ["D-101", "Riley Park", "Ride", "Blue Line", "8:10 AM", "Class", "Office Skills", "9:00 AM", "No"],
  ["D-102", "Jules Moreno", "Ride", "Blue Line", "8:20 AM", "Class", "Office Skills", "9:00 AM", "Yes"],
  ["D-103", "Morgan Ellis", "Independent", "", "", "Work", "Harbor Cafe", "9:15 AM", "No"],
  ["D-104", "Emery Shah", "Ride", "Green Line", "8:25 AM", "Work", "Harbor Cafe", "9:15 AM", "Yes"],
  ["D-105", "Arden Bell", "Independent", "", "", "Class", "Career Lab", "9:30 AM", "No"],
  ["D-106", "Robin King", "Ride", "Green Line", "8:40 AM", "Class", "Career Lab", "9:30 AM", "No"]
] as const

export const onsiteTemplate = [
  ["Participant ID", "Name", "Counseling group", "Start time"],
  ["D-101", "Riley Park", "Peer Support", "9:00 AM"],
  ["D-102", "Jules Moreno", "Peer Support", "9:00 AM"],
  ["D-103", "Morgan Ellis", "Coping Skills", "9:15 AM"],
  ["D-104", "Emery Shah", "Coping Skills", "9:15 AM"],
  ["D-105", "Arden Bell", "Stress Management", "9:30 AM"],
  ["D-106", "Robin King", "Stress Management", "9:30 AM"]
]

export function clockText(value: string): number {
  const military = /^(\d{1,2}):([0-5]\d)(?::00)?$/u.exec(value)
  if (military) return Number(military[1]) * 60 + Number(military[2])
  const parts = /^(0?[1-9]|1[0-2]):([0-5]\d)(?::00)?\s*(am|pm)$/u.exec(value.toLowerCase())
  if (!parts) return Number.NaN
  return (Number(parts[1]) % 12 + (parts[3] === "pm" ? 12 : 0)) * 60 + Number(parts[2])
}

export function previewRoster(rows: readonly DraftRow[]): Review {
  const errors = new Map<number, string>()
  const people: SheetParticipant[] = []
  const ids = new Map<string, number>()
  const destinations = new Map<string, string>()
  rows.forEach(({ row, values }) => {
    const field: Field = (title) => values[title].trim()
    try {
      const person = participant(field, row)
      const key = person.code.toUpperCase()
      const previous = ids.get(key)
      requireValid(previous === undefined, `Participant ID already used on row ${String(previous)}.`)
      const venue = person.destinationName.toLowerCase()
      const identity = `${person.destination}:${person.destinationName}`
      requireValid(
        (destinations.get(venue) ?? identity) === identity,
        "Use a distinct, consistently capitalized name for each class and worksite."
      )
      ids.set(key, row)
      destinations.set(venue, identity)
      people.push(person)
    } catch (error) {
      errors.set(row, error instanceof Error ? error.message : "Invalid row.")
    }
  })
  return { errors, people }
}

function choice<T extends string>(field: Field, column: Column, options: readonly T[]): T {
  const value = field(column).toLowerCase()
  const option = options.find((item) => item.toLowerCase() === value)
  if (option === undefined) throw new Error(`${column} must be ${options.filter(Boolean).join(" or ")}.`)
  return option
}

function clock(field: Field, column: Column): number {
  const minute = clockText(field(column))
  requireValid(minute >= 0 && minute < 1440, `${column} must be a time, e.g. 08:15 or 8:15 AM.`)
  return minute
}

function label(field: Field, column: Column): string {
  const value = field(column)
  if (!value || value.length > 60 || /^[=+@-]|[\r\n\t]/u.test(value)) {
    throw new Error(`${column} must be plain text (1–60 characters).`)
  }
  return value
}

function participant(field: Field, row: number): SheetParticipant {
  const code = field("Participant ID")
  requireValid(
    /^[a-z0-9][a-z0-9_-]{0,31}$/iu.test(code),
    "Participant ID is required. Use up to 32 letters, digits, hyphens or underscores."
  )
  const name = label(field, "Name")
  const destination = choice(field, "Type", ["class", "work"])
  const destinationName = label(field, "Destination")
  if (
    ["building arrivals", "cvr building", "everyone", "independent", "mobility"].includes(destinationName.toLowerCase())
  ) throw new Error("Choose a specific class or worksite name, not a built-in group or stop.")
  const scheduledMinute = clock(field, "Start time")
  requireValid(
    destination !== "work" || scheduledMinute + shiftMinutes < 1440,
    "Use a work start before 8 PM for a same-day four-hour shift."
  )
  const ride = travel(field, scheduledMinute)
  return {
    ...ride,
    code,
    destination,
    destinationId: destinationName,
    destinationName,
    expectedMinute: Math.max(ride.pickupMinute, scheduledMinute - 10),
    id: row,
    mobility: choice(field, "Mobility", ["Yes", "No", ""]) === "Yes",
    name,
    scheduledMinute
  }
}

function requireValid(condition: boolean, message: string): void {
  if (!condition) throw new Error(message)
}

function travel(field: Field, start: number) {
  if (choice(field, "Travel", ["Ride", "Independent"]) === "Independent") {
    requireValid(
      !field("Route") && !field("Pickup time"),
      "Leave Route and Pickup time blank for independent travel."
    )
    return { pickupMinute: 0, routeId: undefined }
  }
  const routeId = label(field, "Route")
  const pickupMinute = clock(field, "Pickup time")
  if (pickupMinute >= start) throw new Error("Pickup time must be before Start time.")
  return { pickupMinute, routeId }
}
