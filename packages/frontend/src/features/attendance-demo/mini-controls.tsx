import { Button, Input, Select } from "@pathableai/react"
import { useState } from "react"

import type { DemoEvent, Participant } from "./model.ts"

import { changeMark, correctMark, type Day, groupMark, type Mark, type Row } from "./mini-day.ts"

export function Action({ kind, label, row, secondary = false }: {
  readonly kind: Mark
  readonly label: string
  readonly row: Row
  readonly secondary?: boolean
}) {
  return (
    <Button
      onClick={() => {
        changeMark(row, kind)
      }}
      type="button"
      variant={secondary ? "low-emphasis" : "primary"}
    >
      {label}
    </Button>
  )
}

export function Batch({ day, kind, label, people, place }: {
  readonly day: Day
  readonly kind: "building_arrived" | "class_present" | "route_arrived"
  readonly label: string
  readonly people: readonly Participant[]
  readonly place: string
}) {
  const [review, setReview] = useState(false)
  if (!people.length) return null
  if (!review) {
    return (
      <Button
        onClick={() => {
          setReview(true)
        }}
        type="button"
        variant="outline"
      >
        {label} ({people.length})
      </Button>
    )
  }
  return (
    <section aria-label={label} className="mini-review">
      <strong>{label} · {place}</strong>
      <p>{people.map((item) => item.name).join(", ")}</p>
      <div className="mini-actions">
        <Button
          onClick={() => {
            groupMark(day, people, kind, place)
            setReview(false)
          }}
          type="button"
        >
          Confirm group
        </Button>
        <Button
          onClick={() => {
            setReview(false)
          }}
          type="button"
          variant="low-emphasis"
        >
          Cancel
        </Button>
      </div>
    </section>
  )
}

export function Filter({ label, options, select, value }: {
  readonly label: string
  readonly options: readonly string[]
  readonly select: (choice: string) => void
  readonly value: string
}) {
  return (
    <Select
      aria-label={label}
      onChange={(event) => {
        select(event.currentTarget.value)
      }}
      value={value}
    >
      {options.map((item) => <option key={item} value={item}>{item}</option>)}
    </Select>
  )
}

export function Search({ query, setQuery }: { readonly query: string; readonly setQuery: (query: string) => void }) {
  return (
    <Input
      aria-label="Search name or destination"
      onChange={(event) => {
        setQuery(event.currentTarget.value)
      }}
      placeholder="Search name or destination"
      type="search"
      value={query}
    />
  )
}

export function Undo({ entry, label, row }: { readonly entry: DemoEvent; readonly label: string; readonly row: Row }) {
  return (
    <Button
      onClick={() => {
        correctMark(row, entry)
      }}
      type="button"
      variant="low-emphasis"
    >
      {label}
    </Button>
  )
}
