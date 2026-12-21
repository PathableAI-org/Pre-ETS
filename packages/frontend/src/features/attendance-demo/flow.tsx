"use client"

import { Button, Heading, Page, Stack, Text } from "@pathableai/react"
import { useState } from "react"

import {
  canRecord,
  changeFlow,
  checkpointMinute,
  checkpoints,
  type FlowRow,
  initialFlow,
  type Step,
  steps
} from "./flow-day.ts"
import { Search } from "./mini-controls.tsx"
import { timeLabel } from "./model.ts"
import { Portrait, Status } from "./shared.tsx"
import { ImportPanel } from "./spreadsheet.tsx"
import "./minimal.css"
import "./flow.css"

interface RosterProps {
  readonly rows: readonly FlowRow[]
  readonly update: (next: readonly FlowRow[]) => void
}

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
  const { history, person } = row
  const latest = history.at(-1)
  return (
    <article aria-label={person.name} className="mini-row">
      <details className="mini-history">
        <summary>
          <Portrait person={person} />
          <span>
            <strong>{person.name}</strong>
            <small>{person.code} · {person.destinationName} · {timeLabel(person.scheduledMinute)}</small>
            <Status tone={latest ? "good" : "neutral"}>{latest ? checkpoints[latest].status : "Expected"}</Status>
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

function PersonHistory({ row, undo }: { readonly row: FlowRow; readonly undo: () => void }) {
  const { history, person } = row
  const latest = history.at(-1)
  return (
    <div className="mini-review">
      <strong>History · {person.name}</strong>
      {!latest && <small>No attendance recorded.</small>}
      <ol className="mini-timeline">
        {history.map((item) => (
          <li key={item}>
            <strong>{timeLabel(checkpointMinute(person, item))} · {checkpoints[item].status}</strong>
            <small>{checkpoints[item].staff}</small>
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
  if (row.history.includes(step)) return <small>✓ {timeLabel(checkpointMinute(row.person, step))}</small>
  if (row.history.includes("Departure")) return <small>Already left</small>
  return <small>Needs {steps[row.history.length]}</small>
}

function Walkthrough({ rows, update }: RosterProps) {
  const [step, setStep] = useState<Step>("Arrival")
  const [query, setQuery] = useState("")
  const [message, setMessage] = useState("")
  const checkpoint = checkpoints[step]
  const next = steps[steps.indexOf(step) + 1]
  const visible = rows.filter(({ person }) =>
    `${person.name} ${person.code} ${person.destinationName}`.toLowerCase().includes(query.toLowerCase().trim())
  )
  const onSite = rows.filter(({ history }) => history.length && !history.includes("Departure"))
  function open(target: Step) {
    setStep(target)
    setMessage("")
    focus("flow-step")
  }
  function record(row: FlowRow, action: "Undo" | Step) {
    update(rows.map((current) => current === row ? changeFlow(row, action) : current))
    setMessage(`${row.person.name} · ${action === "Undo" ? "Last entry undone" : checkpoints[action].status}`)
  }
  return (
    <>
      <nav aria-label="Attendance steps" className="mini-nav flow-nav">
        {steps.map((item, index) => (
          <Button
            aria-pressed={item === step}
            key={item}
            onClick={() => {
              open(item)
            }}
            type="button"
            variant="low-emphasis"
          >
            {index + 1}. {item}
          </Button>
        ))}
      </nav>
      <section className="mini-review" id="flow-step" tabIndex={-1}>
        <div className="mini-head">
          <Heading level={2}>{checkpoint.staff}</Heading>
          <strong>
            {onSite.length} on site · {rows.filter(({ history }) => history.includes("Departure")).length} checked out
          </strong>
        </div>
        <Text>{checkpoint.guide}</Text>
        <small>
          Demo times follow each participant’s schedule (ET). Select a name to review or undo the latest entry.
        </small>
        {next && (
          <Button
            onClick={() => {
              open(next)
            }}
            type="button"
            variant="outline"
          >
            Next: {next}
          </Button>
        )}
      </section>
      <Search query={query} setQuery={setQuery} />
      <div className="mini-feedback" role="status">{message}</div>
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
