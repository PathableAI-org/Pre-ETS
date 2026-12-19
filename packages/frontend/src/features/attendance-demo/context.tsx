"use client"

import { Button, Heading, Label, Page, Select, Stack, Text } from "@pathableai/react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { createContext, type ReactNode, useContext, useState } from "react"

import { demoEndMinute, type DemoEvent, type DemoState, initialState, record, timeLabel, undo } from "./model.ts"

export interface DemoContextValue {
  readonly add: (event: Omit<DemoEvent, "id" | "minute">) => void
  readonly advance: (minutes: number) => void
  readonly correct: (eventId: number, staff: string) => void
  readonly reset: () => void
  readonly state: DemoState
}

const DemoContext = createContext<DemoContextValue | null>(null)

const screens = [
  { href: "/demo/transportation", label: "Transportation" },
  { href: "/demo/arrival", label: "Building arrival" },
  { href: "/demo/mobility", label: "Mobility" },
  { href: "/demo/classroom", label: "Classroom" },
  { href: "/demo/worksite", label: "Worksite" },
  { href: "/demo/overview", label: "Overview" }
] as const

export function DemoShell({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<DemoState>(initialState)
  const [run, setRun] = useState(0)
  const pathname = usePathname()
  const value: DemoContextValue = {
    add: (event) => {
      setState((current) => record(current, event))
    },
    advance: (minutes) => {
      setState((current) => ({ ...current, minute: Math.min(demoEndMinute, current.minute + minutes) }))
    },
    correct: (eventId, staff) => {
      setState((current) => undo(current, eventId, staff))
    },
    reset: () => {
      setState(initialState)
      setRun((current) => current + 1)
    },
    state
  }
  return (
    <DemoContext.Provider value={value}>
      <Page className="attendance-demo-page">
        <Stack className="attendance-demo-shell" gap="lg">
          <header className="attendance-demo-header">
            <Stack gap="sm">
              <Text variant="small">PathAble AI · Fictional data only</Text>
              <Heading level={1}>CVR attendance demo</Heading>
            </Stack>
          </header>
          <nav aria-label="Attendance demo screens" className="attendance-demo-nav">
            <ScreenPicker pathname={pathname} />
            {screens.map(({ href, label }) => (
              <Link aria-current={pathname === href ? "page" : undefined} href={href} key={href} prefetch={false}>
                {label}
              </Link>
            ))}
          </nav>
          <PresenterControls key={pathname} />
          <div id="demo-content" key={run}>{children}</div>
        </Stack>
      </Page>
    </DemoContext.Provider>
  )
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext)
  if (!context) throw new Error("Attendance demo must render inside DemoShell")
  return context
}

function PresenterControls() {
  const { advance, reset, state } = useDemo()
  const [expanded, setExpanded] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <div className="attendance-demo-toolbar attendance-demo-presenter">
      <Text role="status">
        Demo time: <strong>{timeLabel(state.minute)}</strong>
      </Text>
      <Button
        aria-controls="demo-controls"
        aria-expanded={expanded}
        className="attendance-demo-toggle"
        onClick={() => {
          setExpanded(!expanded)
          setConfirmReset(false)
        }}
        type="button"
        variant="low-emphasis"
      >
        Controls <span aria-hidden="true">▾</span>
      </Button>
      <div className="attendance-demo-actions" data-expanded={expanded} id="demo-controls">
        <Text variant="small">Changes reset on reload</Text>
        {confirmReset ? <Text role="alert">Reset all mock activity?</Text> : [10, 30].map((minutes) => (
          <Button
            disabled={state.minute >= demoEndMinute}
            key={minutes}
            onClick={() => {
              advance(minutes)
            }}
            type="button"
            variant="outline"
          >
            +{minutes} minutes
          </Button>
        ))}
        <Button
          onClick={() => {
            setConfirmReset(!confirmReset)
          }}
          type="button"
          variant="outline"
        >
          {confirmReset ? "Keep demo" : "Reset Demo"}
        </Button>
        {confirmReset && (
          <Button
            onClick={() => {
              reset()
              setConfirmReset(false)
            }}
            type="button"
            variant="destructive"
          >
            Confirm reset
          </Button>
        )}
      </div>
    </div>
  )
}

function ScreenPicker({ pathname }: { readonly pathname: string }) {
  const router = useRouter()
  return (
    <div className="attendance-demo-picker">
      <Label htmlFor="demo-screen">Screen</Label>
      <Select
        id="demo-screen"
        onChange={(event) => {
          const path = event.currentTarget.value
          const screen = screens.find(({ href }) => href === path)
          if (screen) router.push(screen.href)
        }}
        value={pathname}
      >
        {screens.map(({ href, label }) => <option key={href} value={href}>{label}</option>)}
      </Select>
    </div>
  )
}
