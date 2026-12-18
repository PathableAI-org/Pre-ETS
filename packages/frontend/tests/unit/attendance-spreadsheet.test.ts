import { describe, expect, it } from "vitest"

import { importedRoster } from "../../src/features/attendance-demo/mini-day.ts"
import {
  guessColumns,
  makeDraft,
  missingSchedule,
  suggestAssignments
} from "../../src/features/attendance-demo/sheet-draft.ts"
import { readRoster } from "../../src/features/attendance-demo/sheet-files.ts"
import { previewRoster } from "../../src/features/attendance-demo/sheet-roster.ts"

describe("spreadsheet attendance demo", () => {
  it("matches split names and an optional ID below a worksheet title without importing unrelated columns", () => {
    const titles = ["Last Name", "Department", "Client_ID", "First name"]
    const rows = makeDraft([["Daily list"], titles, ["Lee", "Ignore this", "0012", "Robin"]], guessColumns(titles), 2)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ row: 3, suggested: [], values: { Name: "Robin Lee", "Participant ID": "0012" } })
    expect(rows.some(missingSchedule)).toBe(true)
    expect(guessColumns(["Name", "Participant name"]).Name).toBeUndefined()
  })

  it("keeps quoted CSV names intact and gives namesakes distinct temporary IDs without assuming attendance", async () => {
    const file = new File(["\uFEFFName\r\n\"Lee, Robin\"\n\n\"Lee, Robin\""], "demo.CSV")
    const [sheet] = await readRoster(file)
    if (!sheet) throw new Error("Missing CSV worksheet")
    const rows = makeDraft(sheet.data, { Name: 0 }, 1)
    expect(rows.map((entry) => entry.row)).toEqual([2, 4])
    const review = previewRoster(rows.map(suggestAssignments))
    expect(review.errors.size).toBe(0)
    const roster = importedRoster(review.people)
    expect(roster.people.map((person) => person.name)).toEqual(["Lee, Robin · DEMO-2", "Lee, Robin · DEMO-4"])
    expect(roster.initial.events.map((event) => event.kind)).toEqual(["scheduled", "scheduled"])
    expect(rows[0]?.values.Destination).toBe("")
  })

  it("preserves supplied ride times and destinations when proposing missing schedule details", () => {
    const titles = ["Full name", "Bus route", "Pickup", "Destination", "Start", "Mobility"]
    const rows = makeDraft(
      [titles, ["Jules Park", "Red Line", 0.34375, "Career Lab", 0.375, true]],
      guessColumns(titles),
      1
    )
    const proposed = rows.map(suggestAssignments)
    expect(proposed[0]?.suggested).toEqual(["Participant ID", "Travel", "Type"])
    const { people } = previewRoster(proposed)
    expect(people[0]).toMatchObject({
      destinationName: "Career Lab",
      mobility: true,
      pickupMinute: 495,
      routeId: "Red Line",
      scheduledMinute: 540
    })
  })

  it.each(
    [
      ["12:00 AM", 0],
      ["12:00 PM", 720],
      ["2:15 pm", 855],
      ["14:15", 855],
      [new Date("1899-12-30T08:15:00Z"), 495]
    ] as const
  )("interprets %s as a wall-clock time without a host timezone shift", (time, expected) => {
    const rows = makeDraft([["Devon Bell", "Independent", "Class", "Studio", time]], {
      Destination: 3,
      Name: 0,
      "Start time": 4,
      Travel: 1,
      Type: 2
    }, 0)
    expect(rows.some(missingSchedule)).toBe(false)
    expect(previewRoster(rows).people[0]?.scheduledMinute).toBe(expected)
  })

  it("reports duplicate IDs and impossible times on their source rows and accepts a corrected preview", () => {
    const titles = ["ID", "Name", "Travel", "Route", "Pickup time", "Type", "Destination", "Start time"]
    const rows = makeDraft(
      [
        titles,
        ["A1", "Jules Park", "Ride", "Blue", "8:00 AM", "Class", "Studio", "9:00 AM"],
        ["a1", "Riley Ray", "Independent", "", "", "Work", "Cafe", "10:00 AM"],
        ["A3", "Jamie Lee", "Ride", "Blue", "9:15 AM", "Class", "Studio", "9:00 AM"],
        ["A4", "Jesse Kim", "Independent", "", "", "Class", "Studio", "24:01"]
      ],
      guessColumns(titles),
      1
    )
    const { errors } = previewRoster(rows)
    expect(errors.size).toBe(3)
    expect(errors.get(3)).toMatch(/ID already used on row 2/)
    expect(errors.get(4)).toMatch(/Pickup time must be before/)
    expect(errors.get(5)).toMatch(/Start time must be a time/)
    const corrected = rows.map((entry) => ({
      ...entry,
      values: { ...entry.values, "Participant ID": `R-${String(entry.row)}`, "Start time": "10:00 AM" }
    }))
    const review = previewRoster(corrected)
    expect(review.errors.size).toBe(0)
    expect(review.people).toHaveLength(4)
    expect(importedRoster(review.people).routes).toEqual(["Blue"])
  })
})
