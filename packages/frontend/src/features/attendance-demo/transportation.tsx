"use client"

import { Button, FormGroup, Label, Select, Stack, Surface, Text } from "@pathableai/react"
import { useState } from "react"

import { useDemo } from "./context.tsx"
import {
  activeEvents,
  arrivalStatus,
  hasEvent,
  lastEvent,
  type Participant,
  participants,
  pickupKinds,
  routes,
  timeLabel,
  transportStatus
} from "./model.ts"
import { Metric, PersonIdentity, SectionTitle, Status } from "./shared.tsx"

const staff = "Terry · Driver"

export function TransportationScreen() {
  const { add, correct, state } = useDemo()
  const [routeId, setRouteId] = useState<string>(routes[0])
  const assigned = participants.filter((person) => person.routeId === routeId)
  const boarded = assigned.filter((person) => hasEvent(state, person.id, "pickup"))
  const pending = boarded.filter((person) => !hasEvent(state, person.id, "route_arrived"))
  const expected = assigned.filter((person) => !hasEvent(state, person.id, "cancelled"))
  const routeStarted = activeEvents(state).some((event) => event.kind === "route_started" && event.routeId === routeId)
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Driver view · confirm the ride first; the destination still confirms attendance separately."
        title="Transportation pickup"
      />
      <FormGroup>
        <Label htmlFor="demo-route">Today's assigned route</Label>
        <Select
          id="demo-route"
          onChange={(event) => {
            setRouteId(event.currentTarget.value)
          }}
          value={routeId}
        >
          {routes.map((route) => <option key={route} value={route}>{route}</option>)}
        </Select>
      </FormGroup>
      <div className="attendance-demo-metrics">
        <Metric label="Expected riders" value={expected.length} />
        <Metric label="Boarded" value={boarded.length} />
        <Metric label="Not boarded" value={expected.length - boarded.length} />
      </div>
      <div className="attendance-demo-actions">
        <Button
          disabled={routeStarted}
          onClick={() => {
            add({ kind: "route_started", routeId, staff })
          }}
          type="button"
        >
          {routeStarted ? "Route started" : "Start Route"}
        </Button>
        {routeStarted && <DropOff key={routeId} pending={pending} />}
      </div>
      <div className="attendance-demo-grid">
        {assigned.map((person) => (
          <PickupCard correct={correct} key={person.id} onAction={add} person={person} state={state} />
        ))}
      </div>
    </Stack>
  )
}

function DropOff({ pending }: { readonly pending: readonly Participant[] }) {
  const { add } = useDemo()
  const [stop, setStop] = useState("")
  const stops = [...new Set(pending.map(stopFor))]
  const currentStop = stops.find((name) => name === stop) ?? stops[0]
  if (!currentStop) return <Text>No riders in transit</Text>
  const droppingOff = pending.filter((person) => stopFor(person) === currentStop)
  return (
    <>
      <FormGroup>
        <Label htmlFor="demo-stop">Drop-off stop</Label>
        <Select
          id="demo-stop"
          onChange={(event) => {
            setStop(event.currentTarget.value)
          }}
          value={currentStop}
        >
          {stops.map((name) => <option key={name} value={name}>{name}</option>)}
        </Select>
      </FormGroup>
      <Button
        onClick={() => {
          for (const person of droppingOff) {
            add({ detail: currentStop, kind: "route_arrived", participantId: person.id, staff })
          }
        }}
        type="button"
        variant="outline"
      >
        Confirm Arrival at stop
      </Button>
      <Text>
        At this stop:{" "}
        {droppingOff.map((person) => person.name).join(", ")}. Staff at the destination confirm attendance separately.
      </Text>
    </>
  )
}

function PickupCard({ correct, onAction, person, state }: {
  readonly correct: ReturnType<typeof useDemo>["correct"]
  readonly onAction: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  const last = lastEvent(state, person.id, pickupKinds)
  const arrival = lastEvent(state, person.id, ["route_arrived"])
  return (
    <Surface aria-label={person.name} as="article" className="attendance-demo-card">
      <Stack gap="md">
        <PersonIdentity person={person} />
        <Text>Pickup {timeLabel(person.pickupMinute)} · {person.routeId}</Text>
        {last && <Text variant="small">Last pickup update: {timeLabel(last.minute)}</Text>}
        <PickupStatus person={person} state={state} />
        {arrival ?
          (
            <Button
              onClick={() => {
                correct(arrival.id, staff)
              }}
              type="button"
              variant="outline"
            >
              Undo drop-off
            </Button>
          ) :
          <PickupControls correct={correct} last={last} onAction={onAction} person={person} />}
      </Stack>
    </Surface>
  )
}

function PickupControls({ correct, last, onAction, person }: {
  readonly correct: ReturnType<typeof useDemo>["correct"]
  readonly last: ReturnType<typeof lastEvent>
  readonly onAction: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
}) {
  return (
    <>
      <div className="attendance-demo-actions">
        {(["pickup", "no_show", "running_late", "cancelled"] as const).map((kind) => (
          <Button
            disabled={last?.kind === kind}
            key={kind}
            onClick={() => {
              onAction({ kind, participantId: person.id, staff })
            }}
            type="button"
            variant={kind === "pickup" ? "primary" : "outline"}
          >
            {({ cancelled: "Cancelled", no_show: "No Show", pickup: "Picked Up", running_late: "Running Late" })[kind]}
          </Button>
        ))}
      </div>
      {last && (
        <Button
          onClick={() => {
            correct(last.id, staff)
          }}
          type="button"
          variant="low-emphasis"
        >
          Undo last pickup status
        </Button>
      )}
    </>
  )
}

function PickupStatus(
  { person, state }: { readonly person: Participant; readonly state: ReturnType<typeof useDemo>["state"] }
) {
  const last = lastEvent(state, person.id, pickupKinds)
  const overdue = !last && state.minute > person.pickupMinute + 15
  return (
    <>
      <Status tone={hasEvent(state, person.id, "pickup") ? "good" : "neutral"}>
        {transportStatus(state, person)}
      </Status>
      {overdue && <Status tone="warn">Expected but never boarded</Status>}
      <Text variant="small">Arrival: {arrivalStatus(state, person)}</Text>
    </>
  )
}

function stopFor(person: Participant): string {
  return person.destination === "class" ? "CVR building" : person.destinationName
}
