import { Button, Heading, Stack } from "@pathableai/react"

import { Action, Batch, Filter, Undo } from "./mini-controls.tsx"
import { arrivalKinds, busStarted, type Day, rideKinds, type Row, startRoute, stopFor, warnings } from "./mini-day.ts"
import { hasEvent, lastEvent, timeLabel, transportStatus } from "./model.ts"
import { Portrait, Status } from "./shared.tsx"

export function Transportation(
  { day, focus, route, setRoute }: {
    readonly day: Day
    readonly focus: string
    readonly route: string
    readonly setRoute: (route: string) => void
  }
) {
  const { state } = day
  const { people: participants, routes } = day.roster
  if (!routes.length) {
    return (
      <Stack gap="md">
        <Heading level={2}>No pickups scheduled</Heading>
        <p>Everyone on this roster travels independently.</p>
        <Button
          onClick={() => {
            day.open("Check-in")
          }}
          type="button"
        >
          Go to check-in
        </Button>
      </Stack>
    )
  }
  const riders = participants.filter((p) => p.routeId === route).sort((a, b) =>
    Number(b.name === focus) - Number(a.name === focus) || a.pickupMinute - b.pickupMinute
  )
  const expected = riders.filter((p) => !hasEvent(state, p.id, "cancelled"))
  const boarded = riders.filter((p) => hasEvent(state, p.id, "pickup"))
  const aboard = boarded.filter((p) => !hasEvent(state, p.id, "route_arrived"))
  const stops = [...new Set(aboard.map(stopFor))]
  const started = busStarted(state, route)
  return (
    <Stack gap="md">
      <div className="mini-head">
        <Heading level={2}>Pickup roster</Heading>
        <Filter label="Route" options={routes} select={setRoute} value={route} />
      </div>
      <div className="mini-progress">
        <div className="mini-head">
          <strong>{boarded.length} of {expected.length} boarded</strong>
          <span>{aboard.length} on board</span>
        </div>
        <progress aria-label="Riders boarded" max={Math.max(1, expected.length)} value={boarded.length} />
      </div>
      {!started && (
        <Button
          onClick={() => {
            startRoute(day, route)
          }}
          type="button"
        >
          Start route
        </Button>
      )}
      {stops.map((stop) => (
        <Batch
          day={day}
          key={route + stop}
          kind="route_arrived"
          label={`Drop off at ${stop}`}
          people={aboard.filter((p) => stopFor(p) === stop)}
          place={stop}
        />
      ))}
      <div className="mini-list">
        {riders.map((person) => <Rider key={person.id} row={{ day, person }} started={started} />)}
      </div>
    </Stack>
  )
}

function Handoff({ row }: { readonly row: Row }) {
  const { day, person } = row
  const arrived = lastEvent(day.state, person.id, arrivalKinds)
  const stop = lastEvent(day.state, person.id, ["route_arrived"])
  if (arrived) {
    return (
      <Button
        onClick={() => {
          day.open("Check-in", person)
        }}
        type="button"
        variant="low-emphasis"
      >
        Arrival verified · View
      </Button>
    )
  }
  return (
    <>
      <Button
        onClick={() => {
          day.open("Check-in", person)
        }}
        type="button"
      >
        Go to check-in
      </Button>
      {stop && <Undo entry={stop} label="Undo drop-off" row={row} />}
    </>
  )
}

function RideActions(row: Row) {
  const { day, person } = row
  const ride = lastEvent(day.state, person.id, rideKinds)
  if (!ride) {
    return (
      <>
        <Action kind="pickup" label="Picked up" row={row} />
        <details className="mini-options">
          <summary>Exception</summary>
          <Action kind="no_show" label="No show" row={row} secondary />
          <Action kind="running_late" label="Running late" row={row} secondary />
          <Action kind="cancelled" label="Cancelled" row={row} secondary />
        </details>
      </>
    )
  }
  if (ride.kind === "route_arrived") return <Handoff row={row} />
  if (ride.kind === "pickup") {
    return (
      <>
        <Action kind="route_arrived" label="Drop off" row={row} />
        <Undo entry={ride} label="Undo pickup" row={row} />
      </>
    )
  }
  return (
    <>
      <Undo entry={ride} label="Undo exception" row={row} />
    </>
  )
}

function Rider({ row, started }: { readonly row: Row; readonly started: boolean }) {
  const { day, person } = row
  const ride = lastEvent(day.state, person.id, rideKinds)
  const overdue = warnings(day.state, person).includes("Pickup overdue")
  return (
    <article aria-label={person.name} className="mini-line">
      <Portrait person={person} />
      <div>
        <strong>{person.name}</strong>
        <small>{timeLabel(person.pickupMinute)} · {person.destinationName}</small>
        <span className="mini-sub">{transportStatus(day.state, person)}{ride && ` · ${timeLabel(ride.minute)}`}</span>
        {overdue && <Status tone="warn">Not boarded · overdue</Status>}
      </div>
      {started && (
        <div className="mini-actions">
          <RideActions {...row} />
        </div>
      )}
    </article>
  )
}
