"use client"

import { Button, Heading, Page, Stack, Text } from "@pathableai/react"
import { useState, useSyncExternalStore } from "react"

import {
  activeEntries,
  canRecord,
  changeFlow,
  checkpointMinute,
  checkpoints,
  type FlowEntry,
  type FlowRow,
  initialFlow,
  type Step,
  steps
} from "./flow-day.ts"
import { Filter, Search } from "./mini-controls.tsx"
import { timeLabel } from "./model.ts"
import { Portrait, Status } from "./shared.tsx"
import { ImportPanel } from "./spreadsheet.tsx"
import "./minimal.css"
import "./flow.css"

interface RosterProps {
  readonly rows: readonly FlowRow[]
  readonly update: (next: readonly FlowRow[]) => void
}

const eastern = { timeStyle: "short", timeZone: "America/New_York" } as const
const clock = new Intl.DateTimeFormat("en-US", eastern)
const calendar = new Intl.DateTimeFormat("en-US", { ...eastern, dateStyle: "medium" })

export function AttendanceFlow({ sample }: { readonly sample: boolean }) {
  const [rows, setRows] = useState(() => initialFlow(sample))
  const [choosing, setChoosing] = useState(false)
  const [run, setRun] = useState(0)
  const initialSource = sample ? "Sample day" : "Empty roster"
  const [source, setSource] = useState(initialSource)
  function replace(next: readonly FlowRow[], label: string) {
    setRows(next)
    setSource(label)
    setRun((current) => current + 1)
    setChoosing(false)
    focus("flow-title")
  }
  return (
    <>
      {choosing && (
        <ImportPanel
          cancel={() => {
            setChoosing(false)
            focus("flow-import")
          }}
          onsite
          start={(people) => {
            replace(people.map((person) => ({ history: [], person })), "Imported roster")
          }}
        />
      )}
      <div hidden={choosing}>
        <Page className="cvr-mini cvr-flow">
          <Stack gap="md">
            <DayHeader
              initialSource={initialSource}
              key={`${String(run)}-${String(choosing)}`}
              reset={() => {
                replace(initialFlow(sample), initialSource)
              }}
              showReset={rows.length > 0}
            />
            <RosterSource
              count={rows.length}
              open={() => {
                setChoosing(true)
              }}
              source={source}
            />
            {rows.length > 0 && <Walkthrough key={`day-${String(run)}`} rows={rows} update={setRows} />}
          </Stack>
        </Page>
      </div>
    </>
  )
}

function DayClock() {
  const now = useSyncExternalStore(subscribeClock, () => calendar.format(Date.now()), () => "")
  return <div className="flow-clock">{now && `${now} ET`}</div>
}

function DayHeader(
  { initialSource, reset, showReset }: {
    readonly initialSource: string
    readonly reset: () => void
    readonly showReset: boolean
  }
) {
  const [confirm, setConfirm] = useState(false)
  return (
    <header className="mini-head">
      <div id="flow-title" tabIndex={-1}>
        <small>PathAble AI · CVR staff demo</small>
        <Heading level={1}>On-site attendance</Heading>
        <DayClock />
      </div>
      {showReset && (
        <div className="mini-actions">
          {confirm && (
            <>
              <Text role="alert">Clear this day and return to the {initialSource.toLowerCase()}?</Text>
              <Button onClick={reset} type="button" variant="destructive">Confirm reset</Button>
            </>
          )}
          <Button
            onClick={() => {
              setConfirm(!confirm)
            }}
            type="button"
            variant="low-emphasis"
          >
            {confirm ? "Cancel" : "Reset demo"}
          </Button>
        </div>
      )}
    </header>
  )
}

function FlowPerson({ record, row, step }: {
  readonly record: (row: FlowRow, action: "Undo" | Step) => void
  readonly row: FlowRow
  readonly step: Step
}) {
  const { person } = row
  const latest = latestStep(row)
  return (
    <article aria-label={person.name} className="mini-row">
      <details className="mini-history">
        <summary>
          <Portrait person={person} />
          <span data-step={latest}>
            <strong>{person.name}</strong>
            <small>
              {person.code} · {step === "Work"
                ? `Work scheduled · ${timeLabel(checkpointMinute(person, step))}`
                : `Counseling: ${person.destinationName} · ${timeLabel(person.scheduledMinute)}`}
            </small>
            <Status>{latest ? checkpoints[latest].status : "Expected"}</Status>
          </span>
        </summary>
        <PersonHistory
          row={row}
          undo={() => {
            record(row, "Undo")
          }}
        />
      </details>
      <div className="mini-next">
        {canRecord(row, step) ?
          (
            <Button
              aria-label={`${checkpoints[step].action} ${person.name} · ${person.code}`}
              data-step={step}
              onClick={() => {
                record(row, step)
              }}
              type="button"
            >
              {checkpoints[step].action}
            </Button>
          ) :
          <StepStatus row={row} step={step} />}
      </div>
    </article>
  )
}

function focus(id: string) {
  requestAnimationFrame(() => {
    document.getElementById(id)?.focus()
  })
}

function latestStep(row: FlowRow) {
  return activeEntries(row).at(-1)?.step
}

function PersonHistory({ row, undo }: { readonly row: FlowRow; readonly undo: () => void }) {
  const { history, person } = row
  const latest = latestStep(row)
  return (
    <div className="mini-review">
      <strong>History · {person.name}</strong>
      {!history.length && <small>No attendance recorded.</small>}
      <ol className="mini-timeline">
        {history.map((entry, index) => (
          <li data-step={entry.step} key={index}>
            <strong>{entry.step} · {checkpoints[entry.step].status}</strong>
            <small>{recordedTime(row, entry, true)}</small>
            <small>Recorded by {entry.staff}</small>
            {entry.undoneBy && (
              <small>Undone by {entry.undoneBy.staff} · {calendar.format(entry.undoneBy.at)} ET</small>
            )}
          </li>
        ))}
      </ol>
      {latest && (
        <Button
          onClick={undo}
          type="button"
          variant="outline"
        >
          Undo {latest.toLowerCase()}
        </Button>
      )}
    </div>
  )
}

function recordedTime(row: FlowRow, entry: FlowEntry, full: boolean) {
  if (entry.at === null) return `Sample · ${timeLabel(checkpointMinute(row.person, entry.step))}`
  return full ? `${calendar.format(entry.at)} ET` : clock.format(entry.at)
}

function RosterSource(
  { count, open, source }: { readonly count: number; readonly open: () => void; readonly source: string }
) {
  return (
    <div className="flow-source">
      <div>
        <strong>
          {source} · {count} {count === 1 ? "participant" : "participants"}
        </strong>
        {count === 0 && (
          <p>
            Import a fictional Excel or CSV file to begin. A column of names is enough. Examples are available on the
            next screen.
          </p>
        )}
        <small>Fictional data only · Reload to reset</small>
      </div>
      <Button
        id="flow-import"
        onClick={open}
        type="button"
        variant={count ? "outline" : "primary"}
      >
        Import roster
      </Button>
    </div>
  )
}

function StepStatus({ row, step }: { readonly row: FlowRow; readonly step: Step }) {
  const entries = activeEntries(row)
  const mark = entries.find((entry) => entry.step === step)
  if (mark) {
    return (
      <small data-step={step}>
        ✓ {recordedTime(row, mark, false)}
        <br />
        {mark.staff.split(" · ")[0]}
      </small>
    )
  }
  if (entries.some((entry) => entry.step === "Departure")) return <small>Already left</small>
  return <small>Needs Arrival</small>
}

function subscribeClock(refresh: () => void) {
  const timer = window.setInterval(refresh, 1000)
  return () => {
    window.clearInterval(timer)
  }
}

function Walkthrough({ rows, update }: RosterProps) {
  const [step, setStep] = useState<Step>("Arrival")
  const [query, setQuery] = useState("")
  const [recorders, setRecorders] = useState<Partial<Record<Step, string>>>({})
  const [message, setMessage] = useState<{ step?: Step | undefined; text: string }>({ text: "" })
  const checkpoint = checkpoints[step]
  const staff = recorders[step] ?? checkpoint.staff[0]
  const visible = rows.filter(({ person }) =>
    `${person.name} ${person.code} ${person.destinationName}`.toLowerCase().includes(query.toLowerCase().trim())
  )
  const latest = rows.map(latestStep)
  const onSite = latest.filter((item) => item && item !== "Departure")
  function open(target: Step) {
    setStep(target)
    setMessage({ text: "" })
    focus("flow-step")
  }
  function record(row: FlowRow, action: "Undo" | Step) {
    const recording = { at: Date.now(), staff }
    update(rows.map((current) => current === row ? changeFlow(row, action, recording) : current))
    setMessage(
      action === "Undo"
        ? { step: latestStep(row), text: `${row.person.name} · Last entry undone` }
        : { step: action, text: `${row.person.name} · ${checkpoints[action].status}` }
    )
  }
  return (
    <>
      <nav aria-label="Attendance steps" className="mini-nav flow-nav">
        {steps.map((item) => (
          <Button
            aria-pressed={item === step}
            data-step={item}
            key={item}
            onClick={() => {
              open(item)
            }}
            type="button"
            variant="low-emphasis"
          >
            {item}
          </Button>
        ))}
      </nav>
      <section className="mini-review" id="flow-step" tabIndex={-1}>
        <div className="mini-head">
          <div className="flow-recorder">
            <strong>Recording as</strong>
            <Filter
              label="Recording as"
              options={checkpoint.staff}
              select={(name) => {
                setRecorders({ ...recorders, [step]: name })
              }}
              value={staff}
            />
          </div>
          <strong>
            {onSite.length} on site · {latest.filter((item) => item === "Departure").length} checked out
          </strong>
        </div>
        <Text>{checkpoint.guide}</Text>
      </section>
      <Search query={query} setQuery={setQuery} />
      <div className="mini-feedback" data-step={message.step} role="status">{message.text}</div>
      {visible.length === 0 && <Text>No matches. Try another name or clear the search.</Text>}
      <ul aria-label="Participant roster" className="mini-roster">
        {visible.map((row) => (
          <li key={row.person.code}>
            <FlowPerson record={record} row={row} step={step} />
          </li>
        ))}
      </ul>
    </>
  )
}
