import type { Sheet } from "read-excel-file/browser"

import { Button, FormGroup, Heading, Label, Select, Stack, Text } from "@pathableai/react"
import { useState } from "react"

import type { DraftRow } from "./sheet-roster.ts"

import {
  guessColumns,
  makeDraft,
  type Mapping,
  type MatchField,
  matchFields,
  missingSchedule,
  onsiteMatches
} from "./sheet-draft.ts"
import { ScheduleReview, type StartDay } from "./sheet-setup.tsx"

interface ColumnProps {
  readonly offset: number
  readonly onsite: boolean
  readonly sheet: Sheet
  readonly start: StartDay
  readonly titles: readonly string[]
}

export function SheetMapping(
  { onsite, sheets, start }: { readonly onsite: boolean; readonly sheets: readonly Sheet[]; readonly start: StartDay }
) {
  const [index, setIndex] = useState(0)
  const sheet = sheets[index]
  if (!sheet) return <Text role="alert">Choose a file containing a worksheet.</Text>
  return (
    <Stack gap="md">
      {sheets.length > 1 && (
        <FormGroup>
          <Label htmlFor="worksheet">Worksheet</Label>
          <Select
            id="worksheet"
            onChange={(event) => {
              setIndex(Number(event.currentTarget.value))
            }}
            value={String(index)}
          >
            {sheets.map((item, i) => <option key={item.sheet} value={String(i)}>{item.sheet}</option>)}
          </Select>
        </FormGroup>
      )}
      <SheetColumns key={index} onsite={onsite} sheet={sheet} start={start} />
    </Stack>
  )
}

function ColumnSelect(
  { mapping, match, name, titles }: {
    readonly mapping: Mapping
    readonly match: (key: MatchField, value: string) => void
    readonly name: MatchField
    readonly titles: readonly string[]
  }
) {
  const id = `match-${name.replaceAll(" ", "-")}`
  return (
    <FormGroup>
      <Label htmlFor={id}>{name}{name === "Name" ? " (required)" : ""}</Label>
      <Select
        id={id}
        onChange={(event) => {
          match(name, event.currentTarget.value)
        }}
        value={String(mapping[name] ?? "")}
      >
        <option value="">{name === "Name" ? "Choose a column" : "Not mapped"}</option>
        {titles.map((title, index) => (
          <option key={index} value={String(index)}>{index + 1} · {title || "Untitled column"}</option>
        ))}
      </Select>
    </FormGroup>
  )
}

function mappingProblem(mapping: Mapping): string {
  if (mapping.Name === undefined) return "Choose the column containing participant names."
  const selected = Object.values(mapping).filter((value) => value !== undefined)
  if (new Set(selected).size !== selected.length) {
    return "Match each spreadsheet column only once. Check the schedule columns too."
  }
  return ""
}

function MatchColumns({ offset, onsite, sheet, start, titles }: ColumnProps) {
  const mode = onsite ? "onsite" : "full"
  const fields = { full: matchFields, onsite: onsiteMatches }[mode]
  const [mapping, setMapping] = useState<Mapping>(() => guessColumns(titles, onsite))
  const [draft, setDraft] = useState<DraftRow[] | null>(null)
  const [error, setError] = useState("")
  function match(key: MatchField, value: string) {
    setMapping({ ...mapping, [key]: value === "" ? undefined : Number(value) })
    setError("")
  }
  function proceed() {
    const problem = mappingProblem(mapping)
    if (problem) {
      setError(problem)
      return
    }
    const rows = makeDraft(sheet.data, mapping, offset, onsite)
    if (!rows.length) {
      setError("No participant rows found. Check the worksheet and heading row.")
      return
    }
    if (rows.length > 200) {
      setError("Choose up to 200 participants per demo day.")
      return
    }
    setDraft(rows)
  }
  if (draft) {
    return (
      <ScheduleReview
        back={() => {
          setDraft(null)
          requestAnimationFrame(() => {
            document.getElementById("match-Name")?.focus()
          })
        }}
        initial={draft}
        mode={mode}
        needsSetup={draft.some(missingSchedule)}
        start={start}
      />
    )
  }
  const field = (key: MatchField) => (
    <ColumnSelect key={key} mapping={mapping} match={match} name={key} titles={titles} />
  )
  return (
    <Stack gap="md">
      <Heading level={2}>Match your columns</Heading>
      <Text>
        Only a name is required. Use one full name or choose first and last names separately. Missing IDs get temporary
        demo IDs.
      </Text>
      <div className="sheet-fields">{fields.slice(0, 3).map(field)}</div>
      <details className="sheet-more">
        <summary>
          Schedule columns · {fields.slice(3).filter((key) => mapping[key] !== undefined).length} matched
        </summary>
        <div className="sheet-fields">{fields.slice(3).map(field)}</div>
      </details>
      <Text variant="small">Unmatched columns are ignored. You can add missing times and destinations next.</Text>
      {error && <p className="sheet-errors" role="alert">{error}</p>}
      <Button onClick={proceed} type="button">Continue to schedule</Button>
    </Stack>
  )
}

function SheetColumns({ onsite, sheet, start }: Pick<ColumnProps, "onsite" | "sheet" | "start">) {
  const [offset, setOffset] = useState(1)
  const first = sheet.data[Math.max(0, offset - 1)] ?? []
  const width = sheet.data.reduce((max, row) => Math.max(max, row.length), first.length)
  const titles = Array.from({ length: width }, (_, index) => offset ? String(first[index] ?? "").trim() : "")
  if (!sheet.data.length) return <Text role="alert">This sheet is empty. Choose another sheet or file.</Text>
  return (
    <Stack gap="md">
      <FormGroup>
        <Label htmlFor="header-row">Column headings</Label>
        <Select
          id="header-row"
          onChange={(event) => {
            setOffset(Number(event.currentTarget.value))
          }}
          value={String(offset)}
        >
          <option value="0">No headings — include the first row</option>
          {sheet.data.slice(0, 10).map((row, i) => (
            <option key={i} value={String(i + 1)}>Row {i + 1} · {row.slice(0, 3).join(" / ").slice(0, 65)}</option>
          ))}
        </Select>
      </FormGroup>
      <MatchColumns key={offset} offset={offset} onsite={onsite} sheet={sheet} start={start} titles={titles} />
    </Stack>
  )
}
