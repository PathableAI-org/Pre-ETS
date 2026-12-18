"use client"

import { Button, Container, Heading, Page, Stack, Text } from "@pathableai/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { createContext, type ReactNode, useContext, useState } from "react"

import { type DemoEvent, type DemoState, initialState, record, timeLabel, undo } from "./model.ts"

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
  const [confirmReset, setConfirmReset] = useState(false)
  const [run, setRun] = useState(0)
  const pathname = usePathname()
  const value: DemoContextValue = {
    add: (event) => {
      setState((current) => record(current, event))
    },
    advance: (minutes) => {
      setState((current) => ({ ...current, minute: Math.min(720, current.minute + minutes) }))
    },
    correct: (eventId, staff) => {
      setState((current) => undo(current, eventId, staff))
    },
    reset: () => {
      setState(initialState)
      setRun((current) => current + 1)
      setConfirmReset(false)
    },
    state
  }
  return (
    <DemoContext.Provider value={value}>
      <Page>
        <Container size="wide">
          <Stack gap="lg">
            <header className="attendance-demo-header">
              <Stack gap="sm">
                <Text variant="small">PathAble AI · Fictional data only</Text>
                <Heading level={1}>CVR attendance demo</Heading>
              </Stack>
            </header>
            <nav aria-label="Attendance demo screens" className="attendance-demo-nav">
              {screens.map(({ href, label }) => (
                <Link aria-current={pathname === href ? "page" : undefined} href={href} key={href} prefetch={false}>
                  {label}
                </Link>
              ))}
            </nav>
            <div className="attendance-demo-toolbar">
              <Text role="status">
                Demo time: <strong>{timeLabel(state.minute)}</strong> · Changes reset on reload
              </Text>
              <div className="attendance-demo-actions">
                <Button
                  disabled={state.minute >= 720}
                  onClick={() => {
                    value.advance(10)
                  }}
                  type="button"
                  variant="outline"
                >
                  +10 minutes
                </Button>
                <Button
                  disabled={state.minute >= 720}
                  onClick={() => {
                    value.advance(30)
                  }}
                  type="button"
                  variant="outline"
                >
                  +30 minutes
                </Button>
                {confirmReset ?
                  (
                    <>
                      <Text>Reset all mock activity?</Text>
                      <Button onClick={value.reset} type="button" variant="destructive">Confirm reset</Button>
                      <Button
                        onClick={() => {
                          setConfirmReset(false)
                        }}
                        type="button"
                        variant="outline"
                      >
                        Keep demo
                      </Button>
                    </>
                  ) :
                  (
                    <Button
                      onClick={() => {
                        setConfirmReset(true)
                      }}
                      type="button"
                      variant="outline"
                    >
                      Reset Demo
                    </Button>
                  )}
              </div>
            </div>
            <div id="demo-content" key={run}>{children}</div>
          </Stack>
        </Container>
      </Page>
    </DemoContext.Provider>
  )
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext)
  if (!context) throw new Error("Attendance demo must render inside DemoShell")
  return context
}
