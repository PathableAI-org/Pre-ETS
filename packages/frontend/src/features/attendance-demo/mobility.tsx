"use client"

import { Button, Stack, Text } from "@pathableai/react"
import { useState } from "react"

import { useDemo } from "./context.tsx"
import { arrivalStatus, lastEvent, type Participant, participants, timeLabel } from "./model.ts"
import { Portrait, SectionTitle, Status } from "./shared.tsx"

const staff = "Casey · Mobility"

export function MobilityScreen() {
  const [lastPerson, setLastPerson] = useState<null | Participant>(null)
  const people = participants.filter((person) => person.mobility)
  return (
    <Stack gap="lg">
      <SectionTitle
        description="Tap a portrait to confirm a mobility checkpoint. Tap it again to undo. Class and work attendance stay separate."
        title="Mobility check-in"
      />
      <div className="attendance-demo-photo-grid">
        {people.map((person) => <MobilityTile key={person.id} onToggle={setLastPerson} person={person} />)}
      </div>
      <div role="status">
        {lastPerson && <MobilityConfirmation person={lastPerson} />}
      </div>
    </Stack>
  )
}

function MobilityConfirmation({ person }: { readonly person: Participant }) {
  const { correct, state } = useDemo()
  const checkpoint = lastEvent(state, person.id, ["mobility_checkpoint"])
  if (!checkpoint) return <Text>Checkpoint cleared for {person.name}.</Text>
  return (
    <div className="attendance-demo-toolbar">
      <Text>Checkpoint confirmed for {person.name}.</Text>
      <Button
        onClick={() => {
          correct(checkpoint.id, staff)
        }}
        type="button"
        variant="outline"
      >
        Undo checkpoint
      </Button>
    </div>
  )
}

function MobilityTile({ onToggle, person }: {
  readonly onToggle: (person: Participant) => void
  readonly person: Participant
}) {
  const { add, correct, state } = useDemo()
  const checkpoint = lastEvent(state, person.id, ["mobility_checkpoint"])
  const checked = Boolean(checkpoint)
  return (
    <button
      aria-label={`Mobility checkpoint for ${person.name}, next ${person.destinationName}`}
      aria-pressed={checked}
      className="attendance-demo-photo-button"
      onClick={() => {
        onToggle(person)
        if (checkpoint) {
          correct(checkpoint.id, staff)
          return
        }
        add({
          detail: `Entrance to ${person.destinationName}`,
          kind: "mobility_checkpoint",
          participantId: person.id,
          staff
        })
      }}
      type="button"
    >
      <Portrait person={person} size="large" />
      <strong>{person.name}</strong>
      <span>{arrivalStatus(state, person)}</span>
      <Status tone={checked ? "good" : "neutral"}>
        {checkpoint ? `✓ Confirmed ${timeLabel(checkpoint.minute)}` : "Tap to confirm"}
      </Status>
      <span>Next: {person.destinationName}</span>
    </button>
  )
}
