import { Button, Heading, Stack, Textarea } from "@pathableai/react"
import { useId, useState } from "react"

import { Action, Batch, Filter, Search, Undo } from "./mini-controls.tsx"
import {
  arrivalKinds,
  changeMark,
  correctMark,
  type Day,
  lookup,
  type Row,
  scheduleLabel,
  warnings,
  workSteps
} from "./mini-day.ts"
import {
  classKinds,
  type DemoEvent,
  type DemoState,
  eventLabel,
  hasEvent,
  lastEvent,
  type Participant,
  timeLabel,
  transportStatus
} from "./model.ts"
import { Portrait, Status } from "./shared.tsx"

const arrivalActions = {
  class: { kind: "building_arrived", label: "At building" },
  work: { kind: "worksite_arrived", label: "At worksite" }
} as const
const filters: Record<string, (person: Participant) => boolean> = {
  "Building arrivals": (p) => p.destination === "class",
  Everyone: () => true,
  Independent: (p) => !p.routeId,
  Mobility: (p) => p.mobility
}

interface ArrivalProps {
  readonly arrived: DemoEvent | undefined
  readonly row: Row
}

export function CheckIn({ day, focus }: { readonly day: Day; readonly focus: string }) {
  const [group, setGroup] = useState("Everyone")
  const [query, setQuery] = useState(focus)
  const groups = [
    "Everyone",
    "Building arrivals",
    "Independent",
    "Mobility",
    ...day.roster.classes,
    ...day.roster.worksites
  ]
  const matches = Object.hasOwn(filters, group) ? filters[group] : undefined
  const people = lookup(day.roster, query).filter((person) =>
    matches ? matches(person) : person.destinationName === group
  )
  return (
    <Stack gap="md">
      <div className="mini-head">
        <Heading level={2}>Check-in</Heading>
        <small>{people.length} shown</small>
      </div>
      <div className="mini-filters">
        <Filter
          label="Roster"
          options={groups}
          select={(choice) => {
            setGroup(choice)
            setQuery("")
          }}
          value={group}
        />
        <Search query={query} setQuery={setQuery} />
      </div>
      <GroupActions day={day} group={group} key={group + query} people={people} />
      {!people.length && <p>No matches. Try another name or roster.</p>}
      <ul aria-label="Check-in roster" className="mini-roster">
        {people.map((person) => (
          <li key={person.id}>
            {group === "Mobility" ? <Assist photo row={{ day, person }} /> : <PersonRow day={day} person={person} />}
          </li>
        ))}
      </ul>
    </Stack>
  )
}

function ArrivalReview({ row }: { readonly row: Row }) {
  const { day, person } = row
  if (!needsRideReview(row)) return null
  const checkpoint = lastEvent(day.state, person.id, [...arrivalKinds, ...classKinds, "work_absent"])
  return (
    <>
      {!checkpoint && (
        <div className="mini-review-arrival">
          <small>No recorded drop-off. Confirm only if here.</small>
          <Action {...arrivalActions[person.destination]} row={row} />
        </div>
      )}
      <Button
        onClick={() => {
          day.open("Transportation", person)
        }}
        type="button"
        variant="low-emphasis"
      >
        Review ride
      </Button>
    </>
  )
}

function Assist({ photo = false, row }: { readonly photo?: boolean; readonly row: Row }) {
  const { day, person } = row
  const assist = lastEvent(day.state, person.id, ["mobility_checkpoint"])
  return (
    <Button
      aria-label={`Mobility assist for ${person.name}`}
      aria-pressed={Boolean(assist)}
      className={photo ? "mini-photo" : "mini-assist"}
      onClick={() => {
        if (assist) correctMark(row, assist)
        else changeMark(row, "mobility_checkpoint", `Next: ${person.destinationName}`)
      }}
      type="button"
      variant="low-emphasis"
    >
      {photo && (
        <>
          <Portrait person={person} />
          <span>
            <strong>{person.name}</strong>
            <small>{person.destinationName} · {transportStatus(day.state, person)}</small>
          </span>
        </>
      )}
      <span>{assist ? `✓ Assisted ${timeLabel(assist.minute)}` : "Mobility assist"}</span>
    </Button>
  )
}

function ClassActions({ arrived, row }: ArrivalProps) {
  const { day, person } = row
  const mark = lastEvent(day.state, person.id, classKinds)
  if (mark) return <Undo entry={mark} label="Undo attendance" row={row} />
  return (
    <>
      {arrived && (
        <>
          <Action kind="class_late" label="Late" row={row} secondary />
          <Undo entry={arrived} label="Undo arrival" row={row} />
        </>
      )}
      <Action kind="class_absent" label="Absent" row={row} secondary />
      <Action kind="class_excused" label="Excused" row={row} secondary />
    </>
  )
}

function GroupActions(
  { day, group, people }: { readonly day: Day; readonly group: string; readonly people: readonly Participant[] }
) {
  const expected = people.filter((p) => !lastEvent(day.state, p.id, ["cancelled", ...classKinds]))
  if (group === "Building arrivals") {
    const ready = expected.filter((p) =>
      hasEvent(day.state, p.id, "route_arrived") && !hasEvent(day.state, p.id, "building_arrived")
    )
    return <Batch day={day} kind="building_arrived" label="Verify arrivals" people={ready} place="CVR building" />
  }
  if (!day.roster.classes.includes(group)) return null
  const ready = expected.filter((p) => hasEvent(day.state, p.id, "building_arrived"))
  return (
    <>
      <small>
        {people.filter((p) => lastEvent(day.state, p.id, ["class_late", "class_present"])).length} present ·{" "}
        {expected.length} outstanding · {ready.length} at building awaiting class
      </small>
      <Batch day={day} kind="class_present" label="Mark arrived group present" people={ready} place={group} />
    </>
  )
}

function needsRideReview({ day, person }: Row) {
  return Boolean(person.routeId) && !hasEvent(day.state, person.id, "route_arrived")
}

function PersonRow(row: Row) {
  const { day, person } = row
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const arrived = lastEvent(day.state, person.id, arrivalKinds)
  const checkpoint = lastEvent(day.state, person.id, [
    ...classKinds,
    ...workSteps,
    "work_absent",
    "building_arrived",
    "cancelled"
  ])
  const issue = warnings(day.state, person)[0]
  return (
    <article aria-label={person.name} className="mini-person">
      <div className="mini-row">
        <Button
          aria-controls={id}
          aria-expanded={expanded}
          className="mini-person-toggle"
          onClick={() => {
            setExpanded(!expanded)
          }}
          type="button"
          variant="low-emphasis"
        >
          <Portrait person={person} />
          <span className="mini-identity">
            <strong>{person.name}</strong>
            <small>{person.destinationName} · {timeLabel(person.scheduledMinute)}</small>
          </span>
          <RowStatus checkpoint={checkpoint} issue={issue} row={row} />
          <span aria-hidden="true" className="mini-chevron">⌄</span>
        </Button>
        <div className="mini-next">
          <NextAction
            checkpoint={checkpoint}
            expand={() => {
              setExpanded(!expanded)
            }}
            expanded={expanded}
            panelId={id}
            row={row}
          />
        </div>
      </div>
      <div className="mini-expanded" hidden={!expanded} id={id}>
        <small>{scheduleLabel(person)} · {transportStatus(day.state, person)}</small>
        {issue && <Status tone="warn">{issue}</Status>}
        <RowOptions arrived={arrived} row={row} />
        <details className="mini-options">
          <summary>History</summary>
          <Timeline person={person} state={day.state} />
        </details>
      </div>
    </article>
  )
}

function RowOptions({ arrived, row }: ArrivalProps) {
  const { day, person } = row
  if (hasEvent(day.state, person.id, "cancelled")) {
    return (
      <Button
        onClick={() => {
          day.open("Transportation", person)
        }}
        type="button"
      >
        Review cancellation
      </Button>
    )
  }
  return (
    <>
      <div className="mini-actions">
        <ArrivalReview row={row} />
        {person.destination === "class"
          ? <ClassActions arrived={arrived} row={row} />
          : <WorkActions arrived={arrived} row={row} />}
        {person.mobility && <Assist row={row} />}
      </div>
      <WorkNote row={row} />
    </>
  )
}

function RowStatus(
  { checkpoint, issue, row }: {
    readonly checkpoint: DemoEvent | undefined
    readonly issue: string | undefined
    readonly row: Row
  }
) {
  if (issue) return <Status tone="warn">{shortIssues[issue] ?? issue}</Status>
  if (checkpoint) {
    return (
      <Status tone={checkpointTone(checkpoint)}>
        {`${eventLabel(checkpoint.kind)} · ${timeLabel(checkpoint.minute)}`}
      </Status>
    )
  }
  return <Status>{transportStatus(row.day.state, row.person)}</Status>
}

function Timeline({ person, state }: { readonly person: Participant; readonly state: DemoState }) {
  return (
    <ol className="mini-timeline">
      {state.events.filter((e) => e.participantId === person.id).sort((a, b) => a.minute - b.minute).map((entry) => (
        <li key={entry.id}>
          <strong>{timeLabel(entry.minute)} · {eventLabel(entry.kind)}</strong>
          <small>{entry.detail}</small>
          <small>{entry.staff}</small>
        </li>
      ))}
    </ol>
  )
}

const steps: Partial<
  Record<
    DemoEvent["kind"],
    { kind: "class_present" | "coach_confirmed" | "shift_started" | "shift_stopped"; label: string; undo: string }
  >
> = {
  building_arrived: { kind: "class_present", label: "Present", undo: "Undo arrival" },
  coach_confirmed: { kind: "shift_started", label: "Start shift", undo: "Undo confirmation" },
  shift_started: { kind: "shift_stopped", label: "Stop shift", undo: "Undo start" },
  worksite_arrived: { kind: "coach_confirmed", label: "Confirm work", undo: "Undo arrival" }
} as const

function NextAction(
  { checkpoint, expand, expanded, panelId, row }: {
    readonly checkpoint: DemoEvent | undefined
    readonly expand: () => void
    readonly expanded: boolean
    readonly panelId: string
    readonly row: Row
  }
) {
  if (!checkpoint) {
    if (!needsRideReview(row)) return <Action {...arrivalActions[row.person.destination]} row={row} />
    return (
      <Button aria-controls={panelId} aria-expanded={expanded} onClick={expand} type="button" variant="outline">
        Verify arrival
      </Button>
    )
  }
  const step = steps[checkpoint.kind]
  if (step) return <Action kind={step.kind} label={step.label} row={row} />
  return (
    <Button aria-controls={panelId} aria-expanded={expanded} onClick={expand} type="button" variant="low-emphasis">
      Details
    </Button>
  )
}

function WorkActions({ arrived, row }: ArrivalProps) {
  const { day, person } = row
  const absent = lastEvent(day.state, person.id, ["work_absent"])
  if (absent) return <Undo entry={absent} label="Undo absence" row={row} />
  if (!arrived) return <Action kind="work_absent" label="Absent" row={row} secondary />
  return <WorkProgress arrived={arrived} row={row} />
}

function WorkLate({ arrived, row }: { readonly arrived: DemoEvent; readonly row: Row }) {
  const late = lastEvent(row.day.state, row.person.id, ["work_late"])
  if (late) return <Undo entry={late} label="Late · Undo" row={row} />
  if (arrived.minute <= row.person.scheduledMinute) return null
  return (
    <>
      <small>After shift start</small>
      <Action kind="work_late" label="Mark late" row={row} secondary />
    </>
  )
}

function WorkNote({ row }: { readonly row: Row }) {
  const [note, setNote] = useState("")
  if (row.person.destination !== "work") return null
  const last = lastEvent(row.day.state, row.person.id, ["exception_note"])
  return (
    <details className="mini-options">
      <summary>Exception note</summary>
      {last && <small>{last.detail}</small>}
      <Textarea
        aria-label="Exception note"
        maxLength={200}
        onChange={(event) => {
          setNote(event.currentTarget.value)
        }}
        placeholder="Fictional details only"
        value={note}
      />
      <Button
        disabled={!note.trim()}
        onClick={() => {
          changeMark(row, "exception_note", note.trim())
          setNote("")
        }}
        type="button"
      >
        Record note
      </Button>
    </details>
  )
}

function WorkProgress({ arrived, row }: { readonly arrived: DemoEvent; readonly row: Row }) {
  const { day, person } = row
  const checkpoint = lastEvent(day.state, person.id, workSteps) ?? arrived
  const start = lastEvent(day.state, person.id, ["shift_started"])
  const step = steps[checkpoint.kind]
  if (!step) {
    return (
      <>
        {start && <small>Actual: {timeLabel(start.minute)} – {timeLabel(checkpoint.minute)}</small>}
        <Undo entry={checkpoint} label="Undo shift stop" row={row} />
      </>
    )
  }
  return (
    <>
      <Undo entry={checkpoint} label={step.undo} row={row} />
      <WorkLate arrived={arrived} row={row} />
    </>
  )
}

const shortIssues: Record<string, string> = {
  "Arrived without recorded drop-off": "Check drop-off",
  "At building; class check-in outstanding": "Awaiting class",
  "At worksite; coach confirmation outstanding": "Awaiting coach",
  "Drop-off recorded; arrival not verified": "Awaiting arrival",
  "Picked up; arrival not confirmed": "In transit · overdue"
}

function checkpointTone(entry: DemoEvent) {
  return ["cancelled", "class_excused"].includes(entry.kind) ? "neutral" : "good"
}
