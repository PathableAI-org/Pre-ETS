"use client"

import { Button, FormGroup, Label, Select, Stack, Surface, Text } from "@pathableai/react"
import { useState } from "react"

import { useDemo } from "./context.tsx"
import {
  classes,
  classKinds,
  type DemoEvent,
  hasEvent,
  lastEvent,
  type Participant,
  participants,
  transportStatus
} from "./model.ts"
import { Metric, PersonIdentity, SectionTitle, Status } from "./shared.tsx"

const staff = "Alex · Instructor"
const choices = [
  { kind: "class_present", label: "Present" },
  { kind: "class_late", label: "Late" },
  { kind: "class_absent", label: "Absent" },
  { kind: "class_excused", label: "Excused" }
] as const

export function ClassroomScreen() {
  const { add, state } = useDemo()
  const [selectedClass, setSelectedClass] = useState<string>(classes[0])
  const [confirmBulk, setConfirmBulk] = useState(false)
  const roster = participants.filter((person) => person.destinationId === selectedClass)
  const outstanding = roster.filter((person) => !lastEvent(state, person.id, [...classKinds, "cancelled"]))
  const arrivedOutstanding = outstanding.filter((person) => hasEvent(state, person.id, "building_arrived"))
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Instructor view · record the session separately from building arrival. These are demo marks, not billing decisions."
        title="Classroom attendance"
      />
      <FormGroup>
        <Label htmlFor="demo-class">Scheduled class</Label>
        <Select
          id="demo-class"
          onChange={(event) => {
            setSelectedClass(event.currentTarget.value)
            setConfirmBulk(false)
          }}
          value={selectedClass}
        >
          {classes.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </FormGroup>
      <div className="attendance-demo-metrics">
        <Metric label="On roster" value={roster.length} />
        <Metric
          label="Present / late"
          value={roster.filter((person) =>
            ["class_late", "class_present"].includes(lastEvent(state, person.id, classKinds)?.kind ?? "")
          ).length}
        />
        <Metric label="Outstanding" value={outstanding.length} />
        <Metric label="At building, not in class" value={arrivedOutstanding.length} />
      </div>
      <BulkClassAction add={add} confirm={confirmBulk} people={arrivedOutstanding} setConfirm={setConfirmBulk} />
      <div className="attendance-demo-grid">
        {roster.map((person) => <ClassCard add={add} key={person.id} person={person} state={state} />)}
      </div>
    </Stack>
  )
}

function BuildingStatus({ arrived }: { readonly arrived: boolean }) {
  return (
    <Status tone={arrived ? "good" : "neutral"}>{arrived ? "At building" : "Building arrival not confirmed"}</Status>
  )
}

function BulkClassAction({ add, confirm, people, setConfirm }: {
  readonly add: ReturnType<typeof useDemo>["add"]
  readonly confirm: boolean
  readonly people: readonly Participant[]
  readonly setConfirm: (value: boolean) => void
}) {
  if (!confirm) {
    return (
      <Button
        disabled={people.length === 0}
        onClick={() => {
          setConfirm(true)
        }}
        type="button"
        variant="outline"
      >
        Mark arrived, outstanding participants Present
      </Button>
    )
  }
  return (
    <div className="attendance-demo-toolbar">
      <Text>Mark present only if in class: {people.map((person) => person.name).join(", ")}</Text>
      <div className="attendance-demo-actions">
        <Button
          disabled={!people.length}
          onClick={() => {
            for (const person of people) add({ kind: "class_present", participantId: person.id, staff })
            setConfirm(false)
          }}
          type="button"
        >
          Confirm bulk attendance
        </Button>
        <Button
          onClick={() => {
            setConfirm(false)
          }}
          type="button"
          variant="outline"
        >
          Cancel
        </Button>
      </div>
    </div>
  )
}

function ClassActions({ add, marked, person }: {
  readonly add: ReturnType<typeof useDemo>["add"]
  readonly marked: DemoEvent | undefined
  readonly person: Participant
}) {
  return (
    <div className="attendance-demo-actions">
      {choices.map(({ kind, label }) => (
        <Button
          disabled={marked?.kind === kind}
          key={kind}
          onClick={() => {
            add({ kind, participantId: person.id, staff })
          }}
          type="button"
          variant="outline"
        >
          {label}
        </Button>
      ))}
    </div>
  )
}

function ClassCard({ add, person, state }: {
  readonly add: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  const marked = lastEvent(state, person.id, classKinds)
  return (
    <Surface aria-label={person.name} as="article" className="attendance-demo-card">
      <Stack gap="sm">
        <PersonIdentity person={person} />
        <Text>Transportation: {transportStatus(state, person)}</Text>
        {hasEvent(state, person.id, "cancelled") ? <Status>Appointment cancelled</Status> : (
          <>
            <ClassStatus marked={marked} person={person} state={state} />
            <ClassActions add={add} marked={marked} person={person} />
          </>
        )}
      </Stack>
    </Surface>
  )
}

function ClassStatus({ marked, person, state }: {
  readonly marked: DemoEvent | undefined
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  const atBuilding = hasEvent(state, person.id, "building_arrived")
  const choice = choices.find((item) => item.kind === marked?.kind)
  const pending = atBuilding ? <Status tone="warn">Awaiting class check-in</Status> : <Status>Not yet in class</Status>
  return (
    <>
      <BuildingStatus arrived={atBuilding} />
      {choice ? <Status>{choice.label}</Status> : pending}
    </>
  )
}
