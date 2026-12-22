"use client"

import { Button, Heading, Page, Stack, Text } from "@pathableai/react"
import { useState, useSyncExternalStore } from "react"

import {
  activeEntries,
  areasFor,
  canRecord,
  changeFlow,
  checkpointMinute,
  checkpoints,
  type FlowEntry,
  type FlowRow,
  initialFlow,
  profiles,
  type Staff,
  type Step
} from "./flow-day.ts"
import { Search } from "./mini-controls.tsx"
import { timeLabel } from "./model.ts"
import { Portrait, Status } from "./shared.tsx"
import { ImportPanel } from "./spreadsheet.tsx"
import "./minimal.css"
import "./flow.css"

interface RosterProps {
  readonly rows: readonly FlowRow[]
  readonly staff: Staff
  readonly update: (next: readonly FlowRow[]) => void
}

const eastern = { timeStyle: "short", timeZone: "America/New_York" } as const
const clock = new Intl.DateTimeFormat("en-US", eastern)
const calendar = new Intl.DateTimeFormat("en-US", { ...eastern, dateStyle: "medium" })

export function AttendanceFlow({ sample }: { readonly sample: boolean }) {
  const [rows, setRows] = useState(() => initialFlow(sample))
  const [staff, setStaff] = useState<Staff>()
  const initialSource = sample ? "Sample day" : "Empty roster"
  const [source, setSource] = useState(initialSource)
  function switchStaff(next?: Staff) {
    setStaff(next)
    focus("flow-title")
  }
  if (!staff) return <StaffSignIn signIn={switchStaff} source={source} />
  return (
    <StaffDay
      initialSource={initialSource}
      onImport={() => {
        setSource("Imported roster")
      }}
      reset={() => {
        setRows(initialFlow(sample))
        setSource(initialSource)
      }}
      rows={rows}
      signOut={() => {
        switchStaff()
      }}
      source={source}
      staff={staff}
      update={setRows}
    />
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

function FlowPerson({ record, row, staff, step }: {
  readonly record: (row: FlowRow, action: "Undo" | Step) => void
  readonly row: FlowRow
  readonly staff: Staff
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
          step={step}
          undo={() => {
            record(row, "Undo")
          }}
        />
      </details>
      <div className="mini-next">
        {canRecord(row, step, staff) ?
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

function PersonHistory({ row, step, undo }: { readonly row: FlowRow; readonly step: Step; readonly undo: () => void }) {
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
      {latest === step && (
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

function StaffDay({ initialSource, onImport, reset, rows, signOut, source, staff, update }: RosterProps & {
  readonly initialSource: string
  readonly onImport: () => void
  readonly reset: () => void
  readonly signOut: () => void
  readonly source: string
}) {
  const [choosing, setChoosing] = useState(false)
  const [run, setRun] = useState(0)
  function restart() {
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
            update(people.map((person) => ({ history: [], person })))
            onImport()
            restart()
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
                reset()
                restart()
              }}
              showReset={rows.length > 0}
            />
            <div className="mini-head flow-session">
              <span>
                Signed in as <strong>{staff}</strong>
              </span>
              <Button onClick={signOut} type="button" variant="outline">Sign out</Button>
            </div>
            <RosterSource
              count={rows.length}
              open={() => {
                setChoosing(true)
              }}
              source={source}
            />
            {rows.length > 0 && <Walkthrough key={`day-${String(run)}`} rows={rows} staff={staff} update={update} />}
          </Stack>
        </Page>
      </div>
    </>
  )
}

function StaffSignIn({ signIn, source }: { readonly signIn: (staff: Staff) => void; readonly source: string }) {
  return (
    <Page className="cvr-mini cvr-flow flow-login">
      <Stack gap="md">
        <header id="flow-title" tabIndex={-1}>
          <small>PathAble AI · CVR staff demo · {source}</small>
          <Heading level={1}>Staff sign-in</Heading>
          <DayClock />
        </header>
        <Text>Choose a fictional profile to sign in. No password is needed.</Text>
        <div className="flow-profiles">
          {profiles.map((name) => {
            const areas = areasFor(name)
            return (
              <Button
                aria-label={`Sign in as ${name}`}
                data-step={areas[0]}
                key={name}
                onClick={() => {
                  signIn(name)
                }}
                type="button"
                variant="low-emphasis"
              >
                <strong>{name}</strong>
                <small>{areas.join(" & ")}</small>
              </Button>
            )
          })}
        </div>
        <small>Sign out to switch staff in this tab. Reloading clears the demo day and signs you out.</small>
      </Stack>
    </Page>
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

function Walkthrough({ rows, staff, update }: RosterProps) {
  const areas = areasFor(staff)
  const [step, setStep] = useState<Step>(areas[0] ?? "Arrival")
  const [query, setQuery] = useState("")
  const [message, setMessage] = useState<{ step?: Step | undefined; text: string }>({ text: "" })
  const checkpoint = checkpoints[step]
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
        {areas.map((item) => (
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
          <Heading level={2}>{step} attendance</Heading>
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
            <FlowPerson record={record} row={row} staff={staff} step={step} />
          </li>
        ))}
      </ul>
    </>
  )
}
