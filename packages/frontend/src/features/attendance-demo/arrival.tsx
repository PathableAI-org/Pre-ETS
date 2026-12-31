"use client"

import { Button, Stack, Surface, Text } from "@pathableai/react"
import { useState } from "react"

import { useDemo } from "./context.tsx"
import {
  arrivalStatus,
  hasEvent,
  lastEvent,
  type Participant,
  participants,
  timeLabel,
  transportStatus
} from "./model.ts"
import { Metric, PersonIdentity, SectionTitle, Status } from "./shared.tsx"

const staff = "Renee · Front desk"

export function ArrivalScreen() {
  const { add, correct, state } = useDemo()
  const [confirmGroup, setConfirmGroup] = useState(false)
  const arrivals = participants.filter((person) =>
    person.destination === "class" && !hasEvent(state, person.id, "cancelled")
  )
  const transported = arrivals.filter((person) => person.routeId)
  const independent = arrivals.filter((person) => !person.routeId)
  const ready = transported.filter((person) =>
    hasEvent(state, person.id, "route_arrived") && !hasEvent(state, person.id, "building_arrived")
  )
  const arrived = arrivals.filter((person) => hasEvent(state, person.id, "building_arrived"))
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Front-desk view · record arrival independently of a ride or a class check-in."
        title="Building arrival"
      />
      <div className="attendance-demo-metrics">
        <Metric label="Expected at building" value={arrivals.length} />
        <Metric label="Confirmed arrivals" value={arrived.length} />
        <Metric label="Transported, awaiting desk" value={ready.length} />
        <Metric
          label="In transit"
          value={transported.filter((person) => arrivalStatus(state, person) === "In transit").length}
        />
        <Metric
          label="Overdue"
          value={arrivals.filter((person) => state.minute > person.expectedMinute && !arrived.includes(person)).length}
        />
      </div>
      {confirmGroup ?
        (
          <div className="attendance-demo-actions">
            <Text>Confirm only if everyone is here: {ready.map((person) => person.name).join(", ")}</Text>
            <Button
              disabled={!ready.length}
              onClick={() => {
                for (const person of ready) add({ kind: "building_arrived", participantId: person.id, staff })
                setConfirmGroup(false)
              }}
              type="button"
            >
              Confirm grouped arrivals
            </Button>
            <Button
              onClick={() => {
                setConfirmGroup(false)
              }}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        ) :
        (
          <Button
            disabled={ready.length === 0}
            onClick={() => {
              setConfirmGroup(true)
            }}
            type="button"
            variant="outline"
          >
            Confirm transported group
          </Button>
        )}
      <ArrivalGroup
        correct={correct}
        heading="Transportation arrivals"
        onAction={add}
        people={transported}
        state={state}
      />
      <ArrivalGroup
        correct={correct}
        heading="Independent arrivals"
        onAction={add}
        people={independent}
        state={state}
      />
    </Stack>
  )
}

function ArrivalAction({ arrivalId, correct, onAction, person }: {
  readonly arrivalId: number | undefined
  readonly correct: ReturnType<typeof useDemo>["correct"]
  readonly onAction: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
}) {
  if (arrivalId !== undefined) {
    return (
      <Button
        onClick={() => {
          correct(arrivalId, staff)
        }}
        type="button"
        variant="outline"
      >
        Undo building arrival
      </Button>
    )
  }
  return (
    <Button
      onClick={() => {
        onAction({
          detail: person.routeId ? "Confirmed at front desk" : "Arrived independently",
          kind: "building_arrived",
          participantId: person.id,
          staff
        })
      }}
      type="button"
    >
      Confirm building arrival
    </Button>
  )
}

function ArrivalCard({ correct, onAction, person, state }: {
  readonly correct: ReturnType<typeof useDemo>["correct"]
  readonly onAction: ReturnType<typeof useDemo>["add"]
  readonly person: Participant
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  const arrival = lastEvent(state, person.id, ["building_arrived"])
  return (
    <Surface aria-label={person.name} as="article" className="attendance-demo-card">
      <Stack gap="sm">
        <PersonIdentity person={person} />
        <Text>Due {timeLabel(person.expectedMinute)} · {transportStatus(state, person)}</Text>
        <ArrivalCardStatus person={person} state={state} />
        <ArrivalAction arrivalId={arrival?.id} correct={correct} onAction={onAction} person={person} />
      </Stack>
    </Surface>
  )
}

function ArrivalCardStatus(
  { person, state }: { readonly person: Participant; readonly state: ReturnType<typeof useDemo>["state"] }
) {
  const arrived = hasEvent(state, person.id, "building_arrived")
  const overdue = !arrived && state.minute > person.expectedMinute
  return (
    <>
      <Status tone={arrived ? "good" : "warn"}>
        {`${arrivalStatus(state, person)}${overdue ? " · overdue" : ""}`}
      </Status>
      <ArrivalDiscrepancy person={person} state={state} />
    </>
  )
}

function ArrivalDiscrepancy(
  { person, state }: { readonly person: Participant; readonly state: ReturnType<typeof useDemo>["state"] }
) {
  if (!person.routeId || hasEvent(state, person.id, "route_arrived")) return null
  return hasEvent(state, person.id, "building_arrived")
    ? <Status tone="warn">Arrived without recorded drop-off</Status>
    : <Text>Confirm only if actually present.</Text>
}

function ArrivalGroup({ correct, heading, onAction, people, state }: {
  readonly correct: ReturnType<typeof useDemo>["correct"]
  readonly heading: string
  readonly onAction: ReturnType<typeof useDemo>["add"]
  readonly people: readonly Participant[]
  readonly state: ReturnType<typeof useDemo>["state"]
}) {
  return (
    <section aria-label={heading}>
      <Stack gap="md">
        <h3>{heading}</h3>
        <div className="attendance-demo-grid">
          {people.map((person) => (
            <ArrivalCard correct={correct} key={person.id} onAction={onAction} person={person} state={state} />
          ))}
        </div>
      </Stack>
    </section>
  )
}
