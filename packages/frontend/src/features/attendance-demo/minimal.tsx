"use client"

import { Button, Heading, Page, Text } from "@pathableai/react"
import { type ReactNode, useState } from "react"

import { CheckIn } from "./mini-check-in.tsx"
import { type Day, type Roster, sampleRoster, type View } from "./mini-day.ts"
import { Overview } from "./mini-overview.tsx"
import { Transportation } from "./mini-route.tsx"
import { timeLabel } from "./model.ts"
import "./minimal.css"

const views = ["Transportation", "Check-in", "Overview"] as const

export function MinimalAttendance() {
  const [run, setRun] = useState(0)
  return (
    <Morning
      key={run}
      reset={() => {
        setRun((value) => value + 1)
      }}
      roster={sampleRoster}
    />
  )
}

export function Morning(
  { firstView, reset, roster, tools }: {
    readonly firstView?: undefined | View
    readonly reset: () => void
    readonly roster: Roster
    readonly tools?: ReactNode
  }
) {
  const [state, setState] = useState(roster.initial)
  const [view, setView] = useState<View>(firstView ?? (roster.firstRoute ? "Transportation" : "Check-in"))
  const [route, setRoute] = useState(roster.firstRoute)
  const [focus, setFocus] = useState("")
  const [message, setMessage] = useState("")
  const day: Day = {
    apply(change, notice) {
      setState(change)
      setMessage(`${timeLabel(state.minute)} · ${notice}`)
    },
    open(next, person) {
      setView(next)
      setFocus(person ? person.name : "")
      if (person?.routeId) setRoute(person.routeId)
      setMessage("")
      window.scrollTo(0, 0)
    },
    roster,
    state
  }
  const screens = {
    "Check-in": <CheckIn day={day} focus={focus} key={focus} />,
    Overview: <Overview day={day} />,
    Transportation: <Transportation day={day} focus={focus} route={route} setRoute={setRoute} />
  }
  return (
    <Page className="cvr-mini">
      <header className="mini-head">
        <div>
          <Text variant="small">PathAble AI · CVR demo</Text>
          <Heading level={1}>Attendance</Heading>
        </div>
        <Clock
          advance={(by) => {
            setState((current) => ({ ...current, minute: Math.min(roster.endMinute, current.minute + by) }))
            setMessage("")
          }}
          endMinute={roster.endMinute}
          minute={state.minute}
          reset={reset}
        />
      </header>
      {tools}
      <nav aria-label="Attendance views" className="mini-nav">
        {views.map((label) => (
          <Button
            aria-pressed={view === label}
            key={label}
            onClick={() => {
              day.open(label)
            }}
            type="button"
            variant="low-emphasis"
          >
            {label}
          </Button>
        ))}
      </nav>
      <div className="mini-feedback" role="status">{message}</div>
      {screens[view]}
      <small>Fictional data only · Reload to reset</small>
    </Page>
  )
}

function Clock(
  { advance, endMinute, minute, reset }: {
    readonly advance: (by: number) => void
    readonly endMinute: number
    readonly minute: number
    readonly reset: () => void
  }
) {
  const [confirm, setConfirm] = useState(false)
  return (
    <details
      className="mini-clock"
      onToggle={(event) => {
        if (!event.currentTarget.open) setConfirm(false)
      }}
    >
      <summary>Demo · {timeLabel(minute)}</summary>
      <div className="mini-actions">
        {confirm
          ? <Button onClick={reset} type="button" variant="destructive">Confirm reset</Button>
          : [10, 30].map((by) => (
            <Button
              disabled={minute >= endMinute}
              key={by}
              onClick={() => {
                advance(by)
              }}
              type="button"
            >
              +{by} min
            </Button>
          ))}
        <Button
          onClick={() => {
            setConfirm(!confirm)
          }}
          type="button"
          variant="low-emphasis"
        >
          {confirm ? "Cancel" : "Reset demo"}
        </Button>
      </div>
    </details>
  )
}
