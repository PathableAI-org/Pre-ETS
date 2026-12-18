import { Button, Heading, Stack } from "@pathableai/react"
import { useState } from "react"

import { Filter, Search } from "./mini-controls.tsx"
import { confirmedKinds, type Day, lookup, type Row, warnings } from "./mini-day.ts"
import {
  arrivalStatus,
  attendanceStatus,
  eventLabel,
  hasEvent,
  lastEvent,
  timeLabel,
  transportStatus
} from "./model.ts"
import { History, Portrait, Status } from "./shared.tsx"

export function Overview({ day }: { readonly day: Day }) {
  const { state } = day
  const participants = day.roster.people
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("Scheduled")
  const groups = {
    Absent: participants.filter((p) => lastEvent(state, p.id, ["class_absent", "work_absent"])),
    "At building": participants.filter((p) => hasEvent(state, p.id, "building_arrived")),
    "At work": participants.filter((p) => hasEvent(state, p.id, "coach_confirmed")),
    Confirmed: participants.filter((p) => lastEvent(state, p.id, confirmedKinds)),
    "Follow-up": participants.filter((p) => warnings(state, p).length),
    "In class": participants.filter((p) => lastEvent(state, p.id, ["class_present", "class_late"])),
    "In transit": participants.filter((p) => arrivalStatus(state, p) === "In transit"),
    "Picked up": participants.filter((p) => hasEvent(state, p.id, "pickup")),
    Scheduled: participants
  }
  const options = Object.entries(groups).map(([name, people]) => ({
    label: `${name} (${String(people.length)})`,
    name,
    people
  }))
  const current = options.find((item) => item.name === filter)
  const visible = lookup(day.roster, query).filter((p) => current?.people.includes(p))
  return (
    <Stack gap="md">
      <Heading level={2}>Today's attendance</Heading>
      <div className="mini-totals">
        {(["Scheduled", "Confirmed", "Follow-up"] as const).map((name) => (
          <Button
            aria-pressed={name === filter}
            key={name}
            onClick={() => {
              setQuery("")
              setFilter(name)
            }}
            type="button"
            variant="low-emphasis"
          >
            <strong>{groups[name].length}</strong>
            {name}
          </Button>
        ))}
      </div>
      <div className="mini-filters">
        <Filter
          label="Attendance status"
          options={options.map((item) => item.label)}
          select={(value) => {
            const match = options.find((item) => item.label === value)
            if (match) setFilter(match.name)
          }}
          value={current?.label ?? ""}
        />
        <Search query={query} setQuery={setQuery} />
      </div>
      {!visible.length && <p>No matching participants.</p>}
      <div className="mini-list">
        {visible.map((person) => <OverviewRow day={day} key={person.id} person={person} />)}
      </div>
    </Stack>
  )
}

function OverviewRow({ day, person }: Row) {
  const { state } = day
  const issues = warnings(state, person)
  const latest = [...state.events].reverse().find((e) => e.participantId === person.id)
  const confirmed = lastEvent(state, person.id, confirmedKinds)
  return (
    <details className="mini-history">
      <summary>
        <Portrait person={person} />
        <span>
          <strong>{person.name}</strong>
          <small>{person.destinationName} · {transportStatus(state, person)} · {arrivalStatus(state, person)}</small>
          {latest && <small>{timeLabel(latest.minute)} · {eventLabel(latest.kind)}</small>}
        </span>
        <Status tone={confirmed ? "good" : "neutral"}>{attendanceStatus(state, person)}</Status>
        {issues.map((issue) => <Status key={issue} tone="warn">{issue}</Status>)}
      </summary>
      <div className="mini-review">
        <div className="mini-actions">
          <Button
            onClick={() => {
              day.open("Check-in", person)
            }}
            type="button"
          >
            Open check-in
          </Button>
          {person.routeId && (
            <Button
              onClick={() => {
                day.open("Transportation", person)
              }}
              type="button"
              variant="outline"
            >
              Review ride
            </Button>
          )}
        </div>
        <History person={person} state={state} />
      </div>
    </details>
  )
}
