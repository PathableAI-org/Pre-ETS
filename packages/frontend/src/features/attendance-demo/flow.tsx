"use client"

import { Button, Heading, Input, Label, Page, Stack, Text } from "@pathableai/react"
import { type ReactNode, useId, useState, useSyncExternalStore } from "react"

import {
  activeEntries,
  areasFor,
  canRecord,
  changeFlow,
  checkpoints,
  type FlowEntry,
  type FlowRow,
  initialFlow,
  nextSampleTime,
  profiles,
  sampleTime,
  type Staff,
  type Step
} from "./flow-day.ts"
import { RileyStory } from "./flow-story.tsx"
import { timeLabel } from "./model.ts"
import { Portrait, Status } from "./shared.tsx"
import { ImportPanel } from "./spreadsheet.tsx"
import "./minimal.css"
import "./flow.css"

interface RosterProps {
  readonly rows: readonly FlowRow[]
  readonly sampleAt: number | undefined
  readonly staff: Staff
  readonly update: (next: readonly FlowRow[]) => void
}

type View = "Roster" | Step

const eastern = { timeStyle: "short", timeZone: "America/New_York" } as const
const clock = new Intl.DateTimeFormat("en-US", eastern)
const calendar = new Intl.DateTimeFormat("en-US", { ...eastern, dateStyle: "medium" })
const recorderRole = {
  Arrival: "front desk staff member",
  Departure: "front desk staff member",
  Group: "counselor",
  Work: "job coach"
} as const

export function AttendanceFlow({ sample }: { readonly sample: boolean }) {
  const [rows, setRows] = useState(() => initialFlow(sample))
  const [staff, setStaff] = useState<Staff>()
  const initialSource = sample ? "Sample day" : "Empty roster"
  const [source, setSource] = useState(initialSource)
  function switchStaff(next?: Staff) {
    setStaff(next)
    focus("flow-title")
  }
  const sampleAt = source === "Sample day" ? sampleTime(rows) : undefined
  if (!staff) return <StaffSignIn rows={rows} sampleAt={sampleAt} signIn={switchStaff} source={source} />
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
      sampleAt={sampleAt}
      signOut={() => {
        switchStaff()
      }}
      source={source}
      staff={staff}
      update={setRows}
    />
  )
}

function AreaSummary({ rows, view }: { readonly rows: readonly FlowRow[]; readonly view: View }) {
  const latest = rows.map(latestStep)
  const waiting = latest.filter((item) => !item).length
  const departed = latest.filter((item) => item === "Departure").length
  const overview = view === "Roster"
  return (
    <section className="mini-review flow-area" data-step={view}>
      <div className="mini-head">
        <Heading level={2}>{overview ? "Full roster" : `${view} attendance`}</Heading>
        <strong>
          {waiting} awaiting arrival · {rows.length - waiting - departed} checked in · {departed} checked out
        </strong>
      </div>
      <Text>
        {overview
          ? "Schedules and attendance records don’t verify current location. Open History for earlier entries."
          : checkpoints[view].guide}
      </Text>
    </section>
  )
}

function AttendanceList({ rows, sampleAt, staff, update, view }: RosterProps & { readonly view: View }) {
  const [query, setQuery] = useState("")
  const [message, setMessage] = useState<{ step?: Step | undefined; text: string }>({ text: "" })
  const term = query.toLowerCase().trim()
  const visible = rows.filter(({ person }) =>
    `${person.name} ${person.code} ${person.destinationName}`.toLowerCase().includes(term)
  )
  function record(row: FlowRow, action: "Undo" | Step) {
    const at = sampleAt === undefined ? Date.now() : nextSampleTime(sampleAt, row, action)
    const recording = { at, staff }
    const changed = changeFlow(row, action, recording)
    if (changed === row) return
    update(rows.map((current) => current === row ? changed : current))
    const identity = `${row.person.name} · ${row.person.code}`
    setMessage(
      action === "Undo"
        ? { step: latestStep(row), text: `${identity} · ${String(latestStep(row))} undone` }
        : { step: action, text: `${identity} · ${checkpoints[action].status}` }
    )
  }
  return (
    <>
      <RosterSearch
        count={visible.length}
        query={query}
        search={(value) => {
          setQuery(value)
          setMessage({ text: "" })
        }}
        total={rows.length}
      />
      <div className="mini-feedback" data-step={message.step} role="status">{message.text}</div>
      <ul aria-label="Participant roster" className="mini-roster">
        {visible.map((row) => (
          <li key={row.person.code}>
            {view === "Roster"
              ? <RosterPerson row={row} />
              : <FlowPerson record={record} row={row} staff={staff} step={view} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function Correction({ row, step, undo }: { readonly row: FlowRow; readonly step: Step; readonly undo: () => void }) {
  return (
    <Button
      aria-label={`Undo ${step.toLowerCase()} for ${row.person.name} · ${row.person.code}`}
      onClick={undo}
      type="button"
      variant="low-emphasis"
    >
      Undo {step.toLowerCase()}
    </Button>
  )
}

function CorrectionHint({ latest, step }: { readonly latest: Step | undefined; readonly step: Step }) {
  if (!latest || latest === step) return null
  return <small>Any {recorderRole[latest]} can undo this entry on the {latest} tab.</small>
}

function DayClock({ sampleAt }: { readonly sampleAt: number | undefined }) {
  if (sampleAt === undefined) return <LiveClock />
  return <div className="flow-clock">Demo time · {calendar.format(sampleAt)} ET</div>
}

function DayHeader(
  { initialSource, reset, sampleAt, showReset }: {
    readonly initialSource: string
    readonly reset: () => void
    readonly sampleAt: number | undefined
    readonly showReset: boolean
  }
) {
  const [confirm, setConfirm] = useState(false)
  return (
    <header className="mini-head">
      <div id="flow-title" tabIndex={-1}>
        <small>PathAble AI · CVR staff demo</small>
        <Heading level={1}>On-site attendance</Heading>
        <DayClock sampleAt={sampleAt} />
      </div>
      {showReset && (
        <div className="mini-actions">
          <Button
            aria-expanded={confirm}
            onClick={() => {
              setConfirm(!confirm)
            }}
            type="button"
            variant="low-emphasis"
          >
            {confirm ? "Cancel reset" : "Reset demo"}
          </Button>
          {confirm && (
            <>
              <Text role="alert">Clear this day and return to the {initialSource.toLowerCase()}?</Text>
              <Button onClick={reset} type="button" variant="destructive">Confirm reset</Button>
            </>
          )}
        </div>
      )}
    </header>
  )
}

function eventTitle(entry: FlowEntry) {
  return `${entry.step} · ${checkpoints[entry.step].status}${entry.undoneBy ? " (undone)" : ""}`
}

function FlowPerson({ record, row, staff, step }: {
  readonly record: (row: FlowRow, action: "Undo" | Step) => void
  readonly row: FlowRow
  readonly staff: Staff
  readonly step: Step
}) {
  const { person } = row
  const latest = latestStep(row)
  const historyId = useId()
  function apply(action: "Undo" | Step) {
    record(row, action)
    // Both the mark and undo buttons disappear. Keep the next Tab in this row's context.
    focus(historyId)
  }
  return (
    <article aria-label={`${person.name} · ${person.code}`} className="mini-row">
      <details className="mini-history">
        <summary id={historyId}>
          <Portrait person={person} />
          <span data-step={latest}>
            <strong>{person.name}</strong>
            <Schedule row={row} />
            <Status>{latest ? `Last recorded: ${checkpoints[latest].status}` : "Expected"}</Status>
          </span>
          <HistoryLabel />
        </summary>
        <PersonHistory row={row}>
          <CorrectionHint latest={latest} step={step} />
        </PersonHistory>
      </details>
      <div className="mini-next">
        {canRecord(row, step, staff) ?
          (
            <MarkButton
              mark={() => {
                apply(step)
              }}
              row={row}
              step={step}
            />
          ) :
          (
            <StepStatus
              row={row}
              step={step}
              undo={() => {
                apply("Undo")
              }}
            />
          )}
      </div>
    </article>
  )
}

function focus(id: string) {
  const trigger = document.activeElement
  requestAnimationFrame(() => {
    // A quick Tab or tap may already have moved focus to the next control.
    if (document.activeElement !== trigger && document.activeElement !== document.body) return
    document.getElementById(id)?.focus()
  })
}

function HistoryLabel() {
  return (
    <span className="flow-history-label">
      History <span aria-hidden="true">⌄</span>
    </span>
  )
}

function latestStep(row: FlowRow) {
  return activeEntries(row).at(-1)?.step
}

function LiveClock() {
  const now = useSyncExternalStore(subscribeClock, () => calendar.format(Date.now()), () => "")
  return <div className="flow-clock">{now && `${now} ET`}</div>
}

function MarkButton({ mark, row, step }: { readonly mark: () => void; readonly row: FlowRow; readonly step: Step }) {
  const noteId = useId()
  const afterGroup = step === "Departure" && latestStep(row) === "Group"
  return (
    <>
      {afterGroup && (
        <small className="flow-departure-note" id={noteId}>
          Last: Group. Leaving now? Check out as usual.
        </small>
      )}
      <Button
        aria-describedby={afterGroup ? noteId : undefined}
        aria-label={`${checkpoints[step].action} ${row.person.name} · ${row.person.code}`}
        data-step={step}
        onClick={mark}
        type="button"
      >
        {checkpoints[step].action}
      </Button>
    </>
  )
}

function PersonHistory({ children, row }: { readonly children?: ReactNode; readonly row: FlowRow }) {
  const { history, person } = row
  // Corrections can come after several other marks. List them in time order, not under the original mark.
  const timeline = history.flatMap((entry) => {
    const events = [{ at: entry.at, correction: false, entry, staff: entry.staff }]
    if (entry.undoneBy) events.push({ ...entry.undoneBy, correction: true, entry })
    return events
  }).sort((a, b) => a.at - b.at)
  return (
    <div className="mini-review">
      <strong>History · {person.name} · {person.code}</strong>
      {!history.length && <small>No attendance recorded.</small>}
      <ol className="mini-timeline">
        {timeline.map(({ at, correction, entry, staff }, index) => (
          <li data-step={entry.step} key={index}>
            <strong>{correction ? `Correction · ${entry.step}` : eventTitle(entry)}</strong>
            <small>{correction ? `${calendar.format(at)} ET` : recordedTime(entry, true)}</small>
            <small>{correction ? "Undone by" : "Recorded by"} {staff}</small>
          </li>
        ))}
      </ol>
      {children}
    </div>
  )
}

function recordedTime(entry: FlowEntry, full: boolean) {
  const time = full ? calendar.format(entry.at) : clock.format(entry.at)
  return `${entry.seeded ? "Sample · " : ""}${time} ET`
}

function RosterPerson({ row }: { readonly row: FlowRow }) {
  const last = activeEntries(row).at(-1)
  const { person } = row
  return (
    <article aria-label={`${person.name} · ${person.code}`} className="flow-directory">
      <details className="mini-history">
        <summary>
          <span>
            <strong>{person.name}</strong>
            <Schedule row={row} />
          </span>
          <span className="flow-progress" data-step={last?.step}>
            {last ?
              (
                <>
                  <Status>{`Last recorded: ${checkpoints[last.step].status}`}</Status>
                  <small>{recordedTime(last, true)} · {last.staff}</small>
                </>
              ) :
              <Status>No check-in recorded</Status>}
          </span>
          <HistoryLabel />
        </summary>
        <PersonHistory row={row} />
      </details>
    </article>
  )
}

function RosterSearch({ count, query, search, total }: {
  readonly count: number
  readonly query: string
  readonly search: (value: string) => void
  readonly total: number
}) {
  return (
    <div className="flow-search">
      <Label htmlFor="flow-search">Search by name, ID or counseling group</Label>
      <div>
        <Input
          id="flow-search"
          onChange={(event) => {
            search(event.currentTarget.value)
          }}
          type="search"
          value={query}
        />
        {query && (
          <Button
            onClick={() => {
              search("")
              focus("flow-search")
            }}
            type="button"
            variant="outline"
          >
            Clear search
          </Button>
        )}
      </div>
      <div role="status">
        {count
          ? `Showing ${String(count)} of ${String(total)}`
          : "No matches. Try another search or clear it to show everyone."}
      </div>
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
            Import a fictional Excel or CSV file. A column of names is enough. Examples are available on the next
            screen. Start with a front desk profile to check people in.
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

function Schedule({ row }: { readonly row: FlowRow }) {
  const { person } = row
  return (
    <small>
      ID {person.code} · Scheduled counseling: {person.destinationName} · {timeLabel(person.scheduledMinute)} ET
    </small>
  )
}

function StaffDay({ initialSource, onImport, reset, rows, sampleAt, signOut, source, staff, update }: RosterProps & {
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
              sampleAt={sampleAt}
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
            <Walkthrough key={`day-${String(run)}`} rows={rows} sampleAt={sampleAt} staff={staff} update={update} />
          </Stack>
        </Page>
      </div>
    </>
  )
}

function StaffSignIn(
  { rows, sampleAt, signIn, source }: Pick<RosterProps, "rows" | "sampleAt"> & {
    readonly signIn: (staff: Staff) => void
    readonly source: string
  }
) {
  return (
    <Page className="cvr-mini cvr-flow flow-login">
      <Stack gap="md">
        <header id="flow-title" tabIndex={-1}>
          <small>PathAble AI · CVR staff demo · {source}</small>
          <Heading level={1}>Staff sign-in</Heading>
          <DayClock sampleAt={sampleAt} />
        </header>
        <Text>Choose a fictional profile to sign in without a password. Fictional data only.</Text>
        {sampleAt !== undefined && <RileyStory rows={rows} />}
        <div className="flow-profiles">
          {profiles.map((name) => {
            const areas = areasFor(name)
            return (
              <Button
                aria-label={`Sign in as ${name} · ${areas.join(" and ")}`}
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

function StepStatus({ row, step, undo }: { readonly row: FlowRow; readonly step: Step; readonly undo: () => void }) {
  const entries = activeEntries(row)
  const mark = entries.find((entry) => entry.step === step)
  if (mark) {
    return (
      <>
        <small data-step={step}>
          <strong>
            <span aria-hidden="true">✓ </span>
            {step} recorded
          </strong>
          <br />
          {recordedTime(mark, false)}
          <br />
          {mark.staff.split(" · ")[0]}
        </small>
        {entries.at(-1) === mark && <Correction row={row} step={step} undo={undo} />}
      </>
    )
  }
  if (entries.some((entry) => entry.step === "Departure")) return <small>Already left</small>
  return <small>Awaiting front desk check-in</small>
}

function subscribeClock(refresh: () => void) {
  const timer = window.setInterval(refresh, 1000)
  return () => {
    window.clearInterval(timer)
  }
}

function Walkthrough({ rows, sampleAt, staff, update }: RosterProps) {
  const views: View[] = [...areasFor(staff), "Roster"]
  const [view, setView] = useState<View>(views[0] ?? "Roster")
  return (
    <>
      <nav aria-label="Attendance areas" className="mini-nav flow-nav">
        {views.map((item) => (
          <Button
            aria-pressed={item === view}
            data-step={item}
            key={item}
            onClick={() => {
              setView(item)
            }}
            type="button"
            variant="low-emphasis"
          >
            {item}
          </Button>
        ))}
      </nav>
      <AreaSummary rows={rows} view={view} />
      {sampleAt !== undefined && <RileyStory rows={rows} staff={staff} view={view} />}
      {rows.length > 0 && (
        <AttendanceList key={view} rows={rows} sampleAt={sampleAt} staff={staff} update={update} view={view} />
      )}
    </>
  )
}
