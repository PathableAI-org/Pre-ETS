"use client"

import { Button, FormGroup, Label, Select, Stack, Surface, Text, Textarea } from "@pathableai/react"
import { useState } from "react"

import { useDemo } from "./context.tsx"
import {
  eventLabel,
  hasEvent,
  lastEvent,
  type Participant,
  participants,
  shiftMinutes,
  timeLabel,
  transportStatus,
  worksites
} from "./model.ts"
import { Metric, PersonIdentity, SectionTitle, Status } from "./shared.tsx"

const staff = "Jordan · Job coach"

interface WorkProps {
  readonly add: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}

export function WorksiteScreen() {
  const { add, state } = useDemo()
  const [worksite, setWorksite] = useState<string>(worksites[0])
  const people = participants.filter((person) => person.destination === "work" && person.destinationId === worksite)
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Confirm arrival, then start and stop each participant’s shift. A pickup alone does not count as work attendance."
        title="Worksite attendance"
      />
      <FormGroup>
        <Label htmlFor="demo-worksite">Selected worksite</Label>
        <Select
          id="demo-worksite"
          onChange={(event) => {
            setWorksite(event.currentTarget.value)
          }}
          value={worksite}
        >
          {worksites.map((site) => <option key={site} value={site}>{site}</option>)}
        </Select>
      </FormGroup>
      <div className="attendance-demo-metrics">
        <Metric label="Scheduled shifts" value={people.length} />
        <Metric
          label="Coach confirmed"
          value={people.filter((person) => hasEvent(state, person.id, "coach_confirmed")).length}
        />
        <Metric
          label="Awaiting confirmation"
          value={people.filter((person) =>
            !lastEvent(state, person.id, ["coach_confirmed", "work_absent", "cancelled"])
          ).length}
        />
      </div>
      <div className="attendance-demo-grid">
        {people.map((person) => <WorkCard add={add} key={person.id} person={person} state={state} />)}
      </div>
    </Stack>
  )
}

function ShiftControls({ person, startMinute }: { readonly person: Participant; readonly startMinute: number }) {
  const { add, correct, state } = useDemo()
  const stopped = lastEvent(state, person.id, ["shift_stopped"])
  if (stopped) {
    return (
      <Stack gap="sm">
        <Text>Actual shift: {timeLabel(startMinute)} – {timeLabel(stopped.minute)}</Text>
        <Button
          onClick={() => {
            correct(stopped.id, staff)
          }}
          type="button"
          variant="outline"
        >
          Undo shift stop
        </Button>
      </Stack>
    )
  }
  return (
    <Button
      onClick={() => {
        add({ kind: "shift_stopped", participantId: person.id, staff })
      }}
      type="button"
    >
      Stop shift
    </Button>
  )
}

function WorkCard({ add, person, state }: {
  readonly add: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  return (
    <Surface aria-label={person.name} as="article" className="attendance-demo-card">
      <Stack gap="md">
        <PersonIdentity person={person} />
        <Text>
          Scheduled {timeLabel(person.scheduledMinute)} – {timeLabel(person.scheduledMinute + shiftMinutes)} · Ride:
          {" "}
          {transportStatus(state, person)}
        </Text>
        {hasEvent(state, person.id, "cancelled") ? <Status>Appointment cancelled</Status> : (
          <>
            <WorkStatus person={person} state={state} />
            {!hasEvent(state, person.id, "work_absent") && <WorkCheckpoints add={add} person={person} state={state} />}
            <WorkExceptions add={add} person={person} state={state} />
            <WorkNote add={add} person={person} />
          </>
        )}
      </Stack>
    </Surface>
  )
}

function WorkCheckpoints({ add, person, state }: WorkProps) {
  const arrived = hasEvent(state, person.id, "worksite_arrived")
  const confirmed = hasEvent(state, person.id, "coach_confirmed")
  const started = lastEvent(state, person.id, ["shift_started"])
  if (started) return <ShiftControls person={person} startMinute={started.minute} />
  return (
    <div className="attendance-demo-actions">
      <Button
        disabled={arrived}
        onClick={() => {
          add({
            detail: person.routeId ? "Worksite arrival" : "Arrived independently",
            kind: "worksite_arrived",
            participantId: person.id,
            staff
          })
        }}
        type="button"
        variant="outline"
      >
        Confirm arrival
      </Button>
      <Button
        disabled={!arrived || confirmed}
        onClick={() => {
          add({ kind: "coach_confirmed", participantId: person.id, staff })
        }}
        type="button"
      >
        Confirm by job coach
      </Button>
      <Button
        disabled={!confirmed}
        onClick={() => {
          add({ kind: "shift_started", participantId: person.id, staff })
        }}
        type="button"
        variant="outline"
      >
        Start shift
      </Button>
    </div>
  )
}

function WorkExceptions({ add, person, state }: WorkProps) {
  const { correct } = useDemo()
  const exception = lastEvent(state, person.id, ["work_late", "work_absent"])
  if (exception) {
    return (
      <div className="attendance-demo-actions">
        <Status tone="warn">{eventLabel(exception.kind)}</Status>
        <Button
          onClick={() => {
            correct(exception.id, staff)
          }}
          type="button"
          variant="outline"
        >
          Undo exception
        </Button>
      </div>
    )
  }
  const arrived = hasEvent(state, person.id, "worksite_arrived")
  return (
    <div className="attendance-demo-actions">
      <WorkExceptionStatus person={person} state={state} />
      <Button
        disabled={!arrived}
        onClick={() => {
          add({ kind: "work_late", participantId: person.id, staff })
        }}
        type="button"
        variant="outline"
      >
        Mark late
      </Button>
      <Button
        disabled={arrived}
        onClick={() => {
          add({ kind: "work_absent", participantId: person.id, staff })
        }}
        type="button"
        variant="outline"
      >
        Mark absent
      </Button>
    </div>
  )
}

function WorkExceptionStatus({ person, state }: { readonly person: Participant; readonly state: WorkProps["state"] }) {
  const arrival = lastEvent(state, person.id, ["worksite_arrived"])
  const clock = arrival ?? state
  if (clock.minute <= person.scheduledMinute) return null
  return <Status tone="warn">{arrival ? "Arrived after shift start" : "Arrival overdue"}</Status>
}

function WorkNote({ add, person }: { readonly add: WorkProps["add"]; readonly person: Participant }) {
  const [note, setNote] = useState("")
  const { state } = useDemo()
  const latest = lastEvent(state, person.id, ["exception_note"])
  return (
    <>
      {latest && <Text role="status">Note at {timeLabel(latest.minute)}: {latest.detail}</Text>}
      <FormGroup>
        <Label htmlFor={`work-note-${String(person.id)}`}>Optional attendance exception note</Label>
        <Textarea
          id={`work-note-${String(person.id)}`}
          maxLength={200}
          onChange={(event) => {
            setNote(event.currentTarget.value)
          }}
          value={note}
        />
      </FormGroup>
      <Button
        disabled={!note.trim()}
        onClick={() => {
          add({ detail: note.trim(), kind: "exception_note", participantId: person.id, staff })
          setNote("")
        }}
        type="button"
        variant="low-emphasis"
      >
        Record note
      </Button>
    </>
  )
}

function WorkStatus({ person, state }: { readonly person: Participant; readonly state: WorkProps["state"] }) {
  const confirmed = hasEvent(state, person.id, "coach_confirmed")
  const checkpoint = lastEvent(state, person.id, [
    "worksite_arrived",
    "coach_confirmed",
    "shift_started",
    "shift_stopped"
  ])
  const label = checkpoint
    ? `${eventLabel(checkpoint.kind)} · ${timeLabel(checkpoint.minute)}`
    : "Arrival not confirmed"
  if (hasEvent(state, person.id, "work_absent")) return null
  return (
    <div role="status">
      <Status tone={confirmed ? "good" : "warn"}>{label}</Status>
    </div>
  )
}
