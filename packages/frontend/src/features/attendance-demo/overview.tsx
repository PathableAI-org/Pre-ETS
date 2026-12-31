"use client"

import { Button, FormGroup, Input, Label, Select, Stack, Text } from "@pathableai/react"
import { useEffect, useRef, useState } from "react"

import { useDemo } from "./context.tsx"
import {
  arrivalStatus,
  attendanceStatus,
  classKinds,
  eventLabel,
  exceptions,
  hasEvent,
  lastEvent,
  type Participant,
  participants,
  timeLabel,
  transportStatus
} from "./model.ts"
import { History, Metric, PersonIdentity, SectionTitle, Status } from "./shared.tsx"

export function OverviewScreen() {
  const { state } = useDemo()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("all")
  const [selected, setSelected] = useState<null | Participant>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (selected) dialog.current?.showModal()
    else dialog.current?.close()
  }, [selected])
  const visible = participants.filter((person) =>
    person.name.toLowerCase().includes(query.toLowerCase()) ||
    person.destinationName.toLowerCase().includes(query.toLowerCase())
  )
    .filter((person) =>
      filter === "all" ||
      (filter === "follow-up" ? exceptions(state, person).length > 0 : person.destination === filter)
    )
  const events = [...state.events].reverse()
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Supervisor view · checkpoints are shared across screens, but each requires its own staff confirmation."
        title="Attendance overview"
      />
      <div className="attendance-demo-metrics attendance-demo-summary">
        <Metric label="Scheduled participants" value={participants.length} />
        <Metric
          label="Picked up"
          value={participants.filter((person) =>
            lastEvent(state, person.id, ["pickup", "no_show", "cancelled", "running_late"])?.kind === "pickup"
          ).length}
        />
        <Metric
          label="In transit"
          value={participants.filter((person) => arrivalStatus(state, person) === "In transit").length}
        />
        <Metric
          label="Arrived at building"
          value={participants.filter((person) => hasEvent(state, person.id, "building_arrived")).length}
        />
        <Metric
          label="Confirmed in class"
          value={participants.filter((person) =>
            ["class_late", "class_present"].includes(lastEvent(state, person.id, classKinds)?.kind ?? "")
          ).length}
        />
        <Metric
          label="Confirmed at work"
          value={participants.filter((person) => hasEvent(state, person.id, "coach_confirmed")).length}
        />
        <Metric
          label="Absent"
          value={participants.filter((person) =>
            (["class_absent", "work_absent"] as const).some((kind) => hasEvent(state, person.id, kind))
          ).length}
        />
        <Metric
          label="Requires follow-up"
          value={participants.filter((person) => exceptions(state, person).length > 0).length}
        />
      </div>
      <Text>
        Totals describe different checkpoints and may overlap; a missing pickup is not automatically an absence from a
        session.
      </Text>
      <div className="attendance-demo-two-col">
        <FormGroup>
          <Label htmlFor="demo-search">Search participant or destination</Label>
          <Input
            id="demo-search"
            onChange={(event) => {
              setQuery(event.currentTarget.value)
            }}
            type="search"
            value={query}
          />
        </FormGroup>
        <FormGroup>
          <Label htmlFor="demo-filter">Filter participants</Label>
          <Select
            id="demo-filter"
            onChange={(event) => {
              setFilter(event.currentTarget.value)
            }}
            value={filter}
          >
            <option value="all">All participants</option>
            <option value="class">Classroom</option>
            <option value="work">Worksite</option>
            <option value="follow-up">Requires follow-up</option>
          </Select>
        </FormGroup>
      </div>
      <div className="attendance-demo-scroll">
        <table aria-label="Today's attendance" className="attendance-demo-table">
          <thead>
            <tr>
              <th scope="col">Participant</th>
              <th scope="col">Transportation</th>
              <th scope="col">Arrival</th>
              <th scope="col">Destination</th>
              <th scope="col">Attendance</th>
              <th scope="col">Last activity</th>
              <th scope="col">Exceptions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((person) => {
              const latest = events.find((event) => event.participantId === person.id)
              const issues = exceptions(state, person)
              return (
                <tr key={person.id}>
                  <td data-label="Participant">
                    <Button
                      aria-label={`View history for ${person.name}`}
                      onClick={(event) => {
                        opener.current = event.currentTarget
                        setSelected(person)
                      }}
                      type="button"
                      variant="low-emphasis"
                    >
                      <PersonIdentity person={person} />
                    </Button>
                  </td>
                  <td data-label="Transportation">
                    {transportStatus(state, person)}
                  </td>
                  <td data-label="Arrival">{arrivalStatus(state, person)}</td>
                  <td data-label="Destination">{person.destinationName}</td>
                  <td data-label="Attendance">{attendanceStatus(state, person)}</td>
                  <td data-label="Last activity">
                    {latest ? `${timeLabel(latest.minute)} · ${eventLabel(latest.kind)}` : "Scheduled"}
                  </td>
                  <td data-label="Exceptions">
                    {issues.length ? issues.map((issue) => <Status key={issue} tone="warn">{issue}</Status>) : "None"}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {visible.length === 0 && <Text>No matching participants.</Text>}
      <dialog
        aria-label="Participant attendance history"
        className="attendance-demo-side"
        onClose={() => {
          setSelected(null)
          opener.current?.focus()
        }}
        ref={dialog}
      >
        <Stack gap="lg">
          <Button
            onClick={() => {
              dialog.current?.close()
            }}
            type="button"
            variant="outline"
          >
            Close history
          </Button>
          {selected && <History person={selected} state={state} />}
        </Stack>
      </dialog>
    </Stack>
  )
}
