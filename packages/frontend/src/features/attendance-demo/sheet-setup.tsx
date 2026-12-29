import { Button, FormGroup, Heading, Input, Label, Select, Stack, Text } from "@pathableai/react"
import { useState } from "react"

import { onsiteFields, suggestAssignments, suggestCounseling } from "./sheet-draft.ts"
import {
  type Column,
  type DraftRow,
  headers,
  previewRoster,
  type Review,
  type SheetParticipant
} from "./sheet-roster.ts"

export interface SetupProps {
  readonly back: () => void
  readonly initial: readonly DraftRow[]
  readonly mode: "full" | "onsite"
  readonly needsSetup: boolean
  readonly start: StartDay
}

export type StartDay = (people: readonly SheetParticipant[], suggested: boolean) => void

const choices: Partial<Record<Column, readonly string[]>> = {
  Mobility: ["Yes", "No"],
  Travel: ["Ride", "Independent"],
  Type: ["Class", "Work"]
}
const placeholders: Partial<Record<Column, string>> = { "Pickup time": "8:15 AM", "Start time": "9:00 AM" }

const reviews = {
  full: {
    columns: headers,
    instructions: "Work shifts last four hours. Blank mobility means no assignment.",
    suggest: suggestAssignments,
    summary: summaryText
  },
  onsite: {
    columns: onsiteFields,
    instructions: "Destination is the counseling group. Participants can go straight to work after arrival.",
    suggest: suggestCounseling,
    summary: ({ values }: DraftRow) => `${values.Destination} · ${values["Start time"]}`
  }
}

interface EditorProps {
  readonly entry: DraftRow
  readonly problem: string | undefined
  readonly review: typeof reviews[SetupProps["mode"]]
  readonly update: (row: DraftRow) => void
}

export function ScheduleReview({ back, initial, mode, needsSetup, start }: SetupProps) {
  const [rows, setRows] = useState<null | readonly DraftRow[]>(needsSetup ? null : initial)
  const review = reviews[mode]
  if (!rows) {
    return (
      <Stack gap="md">
        <div ref={focusStep} tabIndex={-1}>
          <Heading level={2}>Set up the day</Heading>
        </div>
        <Text>
          {initial.length}{" "}
          participant rows found. Some schedules are missing. Keep the details from your file and choose how to fill in
          the blanks.
        </Text>
        <Button
          onClick={() => {
            setRows(initial.map(review.suggest))
          }}
          type="button"
        >
          Use fictional demo assignments
        </Button>
        <Button
          onClick={() => {
            setRows(initial)
          }}
          type="button"
          variant="outline"
        >
          Set assignments manually
        </Button>
        <Button onClick={back} type="button" variant="low-emphasis">Back to columns</Button>
      </Stack>
    )
  }
  const result = previewRoster(rows)
  const hasSuggestions = rows.some((item) => item.suggested.some((key) => key !== "Participant ID"))
  return (
    <Stack gap="md">
      <div key="review" ref={focusStep} tabIndex={-1}>
        <Heading level={2}>Review your demo day</Heading>
      </div>
      <Text>
        Expand a row to edit it. Times are Eastern (ET). {review.instructions}
      </Text>
      {hasSuggestions && (
        <p className="sheet-suggestion">
          Demo values are fictional suggestions, added only where your file had blanks.
        </p>
      )}
      <ReviewSummary onsite={mode === "onsite"} result={result} total={rows.length} />
      <div className="sheet-rows">
        {rows.map((entry) => (
          <EditRow
            entry={entry}
            key={entry.row}
            problem={result.errors.get(entry.row)}
            review={review}
            update={(next) => {
              setRows((current) => current?.map((item) => item.row === entry.row ? next : item) ?? null)
            }}
          />
        ))}
      </div>
      <Text>Starting a new day clears the current attendance in this tab. Your original file stays unchanged.</Text>
      <Button
        disabled={result.errors.size > 0}
        onClick={() => {
          start(result.people, hasSuggestions)
        }}
        type="button"
      >
        Start new demo day
      </Button>
      <Button onClick={back} type="button" variant="low-emphasis">Back to columns (discard row edits)</Button>
    </Stack>
  )
}

function EditCell(
  { column, edit, entry }: {
    readonly column: Column
    readonly edit: (column: Column, value: string) => void
    readonly entry: DraftRow
  }
) {
  const id = `row-${String(entry.row)}-${column.replaceAll(" ", "-")}`
  const options = choices[column]
  const value = entry.values[column]
  return (
    <FormGroup>
      <Label htmlFor={id}>{column}{entry.suggested.includes(column) ? " (demo)" : ""} · Row {entry.row}</Label>
      {options ?
        (
          <Select
            id={id}
            onChange={(event) => {
              edit(column, event.currentTarget.value)
            }}
            value={value}
          >
            <option value="">Choose…</option>
            {!["", ...options].includes(value) && <option value={value}>{value} (check value)</option>}
            {options.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
        ) :
        (
          <Input
            id={id}
            onChange={(event) => {
              edit(column, event.currentTarget.value)
            }}
            placeholder={placeholders[column]}
            value={value}
          />
        )}
    </FormGroup>
  )
}

function EditRow({ entry, problem, review, update }: EditorProps) {
  const { row, suggested, values } = entry
  const [expanded, setExpanded] = useState(false)
  function edit(key: Column, input: string) {
    const changes: Partial<DraftRow["values"]> = { [key]: input }
    if (key === "Travel" && input === "Independent") {
      changes.Route = ""
      changes["Pickup time"] = ""
    }
    update({
      ...entry,
      suggested: suggested.filter((item) => !Object.hasOwn(changes, item)),
      values: { ...values, ...changes }
    })
  }
  return (
    <details
      className="sheet-row"
      onToggle={(event) => {
        setExpanded(event.currentTarget.open)
      }}
    >
      <summary id={`review-${String(row)}`}>
        <span>
          Edit row {row} · <strong>{values.Name}</strong>
        </span>
        <small>
          {values["Participant ID"]} · {review.summary(entry)}
        </small>
        {suggested.length > 0 && <small className="sheet-source">Demo values: {suggested.join(", ")}</small>}
        {problem && <small className="sheet-problem">{problem}</small>}
      </summary>
      {expanded && (
        <div className="sheet-fields">
          {review.columns.map((key) => <EditCell column={key} edit={edit} entry={entry} key={key} />)}
        </div>
      )}
    </details>
  )
}

function focusStep(element: HTMLDivElement | null): void {
  element?.focus()
}

function ReviewSummary(
  { onsite, result, total }: { readonly onsite: boolean; readonly result: Review; readonly total: number }
) {
  const { errors, people } = result
  if (errors.size) {
    return (
      <div className="sheet-errors" role="alert">
        <strong>{errors.size} of {total} rows need attention.</strong>{" "}
        Expand a row to fix it. Your current day is still available.
        <ul>
          {[...errors].slice(0, 5).map(([row, issue]) => (
            <li key={row}>
              <a
                href={`#review-${String(row)}`}
                onClick={(event) => {
                  event.preventDefault()
                  const summary = document.getElementById(`review-${String(row)}`)
                  const details = summary?.closest("details")
                  if (details) details.open = true
                  summary?.focus()
                }}
              >
                Edit row {row}
              </a>: {issue}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <p className="mini-feedback" role="status">
      {total} ready
      {!onsite && (
        <>
          {" "}
          · {people.filter((person) => person.routeId).length} riding ·{" "}
          {people.filter((person) => person.mobility).length} with mobility assistance
        </>
      )}
    </p>
  )
}

function summaryText({ values }: DraftRow): string {
  const ride = [values.Travel, values.Route, values["Pickup time"]].filter(Boolean).join(" · ")
  const destination = [values.Type, values.Destination, values["Start time"]].filter(Boolean).join(" · ")
  return [ride, destination, values.Mobility === "Yes" ? "Mobility assist" : ""].filter(Boolean).join(" → ")
}
