import type { CellValue, Row } from "read-excel-file/browser"

import { timeLabel } from "./model.ts"
import { clockText, type Column, type DraftRow, headers, type Values } from "./sheet-roster.ts"

export type Mapping = Partial<Record<"Last name" | Column, number | undefined>>
export type MatchField = keyof Mapping

const aliases: Record<MatchField, readonly string[]> = {
  Destination: ["destination name", "class or worksite"],
  "Last name": ["last", "surname", "family name"],
  Mobility: ["mobility assistance", "mobility assist"],
  Name: ["participant", "participant name", "full name", "client name", "consumer name", "first name", "first"],
  "Participant ID": ["id", "client id", "consumer id", "participant number"],
  "Pickup time": ["pickup", "pick up time"],
  Route: ["bus route", "route name"],
  "Start time": ["start", "scheduled time", "shift start"],
  Travel: ["travel mode", "transportation"],
  Type: ["destination type"]
}

export const matchFields: readonly MatchField[] = ["Name", "Last name", ...headers.filter((key) => key !== "Name")]
export const onsiteFields = ["Name", "Participant ID", "Destination", "Start time"] as const
export const onsiteMatches = ["Name", "Last name", "Participant ID", "Destination", "Start time"] as const

export function guessColumns(titles: readonly string[], onsite = false): Mapping {
  const result: Mapping = {}
  const names = titles.map(normalize)
  for (const key of onsite ? onsiteMatches : matchFields) {
    const candidates = [key, ...aliases[key]].map(normalize)
    if (onsite && key === "Destination") candidates.push("counselinggroup", "group", "session", "class")
    const matches = names.flatMap((name, index) => candidates.includes(name) ? [index] : [])
    if (matches.length === 1) result[key] = matches[0]
  }
  if (!["first", "firstname"].some((label) => label === names[Number(result.Name)])) delete result["Last name"]
  return result
}

export function makeDraft(data: readonly Row[], mapping: Mapping, offset: number, onsite = false): DraftRow[] {
  return data.slice(offset).flatMap((cells, index) => {
    if (!cells.some((cell) => String(cell ?? "").trim())) return []
    const row = index + offset + 1
    const value = (key: MatchField) => mappedCell(key, cells[mapping[key] ?? -1])
    const code = value("Participant ID")
    const values: Values = {
      Destination: value("Destination"),
      Mobility: value("Mobility"),
      Name: [value("Name"), value("Last name")].filter(Boolean).join(" "),
      "Participant ID": code || `DEMO-${String(row)}`,
      "Pickup time": value("Pickup time"),
      Route: value("Route"),
      "Start time": value("Start time"),
      Travel: onsite ? "Independent" : value("Travel"),
      Type: onsite ? "Class" : value("Type")
    }
    return [{ row, suggested: code ? [] : ["Participant ID" as const], values }]
  })
}

export function missingSchedule({ values }: DraftRow): boolean {
  const required: Column[] = ["Type", "Destination", "Start time", "Travel"]
  if (values.Travel.toLowerCase() === "ride") required.push("Route", "Pickup time")
  return required.some((key) => !values[key].trim())
}

export function suggestAssignments(entry: DraftRow, index: number): DraftRow {
  return proposeSchedule(entry, index, "Office Skills")
}

export function suggestCounseling(entry: DraftRow, index: number): DraftRow {
  return proposeSchedule(entry, index, "Peer Support")
}

function displayTime(cell: CellValue | null | undefined, value: string): string {
  if (cell instanceof Date) return timeLabel(cell.getUTCHours() * 60 + cell.getUTCMinutes())
  const minute = typeof cell === "number" ? Math.round(cell * 1440) : clockText(value)
  return validMinute(minute) ? timeLabel(minute) : value
}

function proposeSchedule(entry: DraftRow, index: number, group: string): DraftRow {
  const values = { ...entry.values }
  const suggested = [...entry.suggested]
  const fill = (key: Column, value: string) => {
    if (values[key]) return
    values[key] = value
    suggested.push(key)
  }
  fill("Travel", travelSuggestion(values, index))
  fill("Type", index % 2 === 0 ? "Class" : "Work")
  fill("Destination", values.Type.toLowerCase() === "class" ? group : "Harbor Cafe")
  fill("Start time", suggestedStart(values))
  if (values.Travel.toLowerCase() === "ride") {
    fill("Route", "Blue Line")
    fill("Pickup time", suggestedPickup(values))
  }
  return { ...entry, suggested, values }
}

function validMinute(minute: number): boolean {
  return Number.isInteger(minute) && minute >= 0 && minute < 1440
}

const readers: Partial<Record<MatchField, (cell: CellValue | null | undefined, value: string) => string>> = {
  Mobility: (_cell, value) => mobilityValue(value),
  "Pickup time": displayTime,
  "Start time": displayTime,
  Travel: (_cell, value) => canonical(value, ["Ride", "Independent"]),
  Type: (_cell, value) => canonical(value, ["Class", "Work"])
}

function canonical(value: string, choices: readonly string[]): string {
  return choices.find((option) => option.toLowerCase() === value.toLowerCase()) ?? value
}

function mappedCell(key: MatchField, cell: CellValue | null | undefined): string {
  const value = String(cell ?? "").trim()
  return readers[key]?.(cell, value) ?? value
}

function mobilityValue(value: string): string {
  if (["1", "true", "yes"].includes(value.toLowerCase())) return "Yes"
  if (["0", "false", "no"].includes(value.toLowerCase())) return "No"
  return value
}

function normalize(title: string): string {
  return title.toLowerCase().replace(/[\s_-]+/gu, "")
}

function suggestedPickup(values: Values): string {
  const start = clockText(values["Start time"])
  return validMinute(start) ? timeLabel(Math.max(0, start - 45)) : "8:15 AM"
}

function suggestedStart(values: Values): string {
  const pickup = clockText(values["Pickup time"])
  if (pickup >= 540) return timeLabel(Math.min(1439, pickup + 45))
  return "9:00 AM"
}

function travelSuggestion(values: Values, index: number): string {
  if (values.Route || values["Pickup time"]) return "Ride"
  return index % 3 === 1 ? "Independent" : "Ride"
}
