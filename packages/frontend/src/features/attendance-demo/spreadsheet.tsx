"use client"

import type { Sheet } from "read-excel-file/browser"

import { Button, FormGroup, Heading, Input, Label, Page, Stack, Text } from "@pathableai/react"
import { useState } from "react"

import type { StartDay } from "./sheet-setup.tsx"

import { importedRoster, type Roster, sampleRoster } from "./mini-day.ts"
import { Morning } from "./minimal.tsx"
import { downloadTemplate, type Format, readRoster } from "./sheet-files.ts"
import { SheetMapping } from "./sheet-mapping.tsx"
import "./spreadsheet.css"

export interface ImportProps {
  readonly cancel: () => void
  readonly onsite?: boolean | undefined
  readonly start: StartDay
}

export function ImportPanel({ cancel, onsite = false, start }: ImportProps) {
  const [busy, setBusy] = useState(false)
  const [sheets, setSheets] = useState<Sheet[]>([])
  const [error, setError] = useState("")
  async function choose(file: File, input: HTMLInputElement) {
    setSheets([])
    setError("")
    setBusy(true)
    try {
      setSheets(await readRoster(file))
    } catch (problem) {
      input.value = ""
      setError(problem instanceof Error ? problem.message : "Choose another Excel or CSV file.")
    } finally {
      setBusy(false)
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) input.focus()
      })
    }
  }
  return (
    <Page className="cvr-mini sheet-import">
      <header className="mini-head" ref={focusSection} tabIndex={-1}>
        <Heading level={1}>Import roster</Heading>
        <Button onClick={cancel} type="button" variant="low-emphasis">Cancel import</Button>
      </header>
      <Text>
        Start with just names, or include a schedule. Use fictional data only. This file is read in your browser.
      </Text>
      <FormGroup>
        <Label htmlFor="sheet-file">Choose a spreadsheet</Label>
        <small id="sheet-help">Excel (.xlsx) or UTF-8 CSV · Up to 1 MB and 200 people</small>
        <Input
          accept=".xlsx,.csv"
          aria-describedby="sheet-help sheet-error"
          aria-invalid={Boolean(error)}
          disabled={busy}
          id="sheet-file"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) void choose(file, event.currentTarget)
          }}
          type="file"
        />
        <div id="sheet-error" role="alert">{error}</div>
      </FormGroup>
      <div role="status">{busy ? "Reading file…" : fileStatus(sheets)}</div>
      {sheets.length > 0
        ? <SheetMapping onsite={onsite} sheets={sheets} start={start} />
        : <Templates onsite={onsite} />}
      <Button onClick={cancel} type="button" variant="low-emphasis">Cancel and keep current day</Button>
    </Page>
  )
}

export function SpreadsheetAttendance() {
  const [roster, setRoster] = useState<Roster>(sampleRoster)
  const [choosing, setChoosing] = useState(false)
  const [suggested, setSuggested] = useState(false)
  const [run, setRun] = useState(0)
  function replace(next: Roster, hasSuggestions: boolean) {
    setRoster(next)
    setSuggested(hasSuggestions)
    setRun((value) => value + 1)
    setChoosing(false)
    requestAnimationFrame(() => {
      document.getElementById("sheet-day")?.focus()
    })
  }
  const sample = roster === sampleRoster
  return (
    <>
      {choosing && (
        <ImportPanel
          cancel={() => {
            setChoosing(false)
            requestAnimationFrame(() => {
              document.getElementById("import-roster")?.focus()
            })
          }}
          start={(people, hasSuggestions) => {
            replace(importedRoster(people), hasSuggestions)
          }}
        />
      )}
      <div hidden={choosing}>
        <Morning
          firstView={sample ? "Check-in" : undefined}
          key={run}
          reset={() => {
            replace(sampleRoster, false)
          }}
          roster={roster}
          tools={
            <RosterBar
              count={roster.people.length}
              open={() => {
                setChoosing(true)
              }}
              restore={() => {
                replace(sampleRoster, false)
              }}
              sample={sample}
              suggested={suggested}
            />
          }
        />
      </div>
    </>
  )
}

function fileStatus(sheets: readonly Sheet[]): string {
  if (!sheets.length) return ""
  return sheets.length > 1
    ? "File ready. Select a worksheet and match its columns."
    : "File ready. Check the matched columns below."
}

function focusSection(element: HTMLElement | null): void {
  element?.focus()
}

function RestoreSample({ restore }: { readonly restore: () => void }) {
  const [confirm, setConfirm] = useState(false)
  if (!confirm) {
    return (
      <Button
        onClick={() => {
          setConfirm(true)
        }}
        type="button"
        variant="low-emphasis"
      >
        Return to sample
      </Button>
    )
  }
  return (
    <div className="mini-actions">
      <Text role="alert">Clear imported attendance?</Text>
      <Button onClick={restore} type="button" variant="destructive">Restore sample day</Button>
      <Button
        onClick={() => {
          setConfirm(false)
        }}
        type="button"
        variant="low-emphasis"
      >
        Keep current day
      </Button>
    </div>
  )
}

function RosterBar(
  { count, open, restore, sample, suggested }: {
    readonly count: number
    readonly open: () => void
    readonly restore: () => void
    readonly sample: boolean
    readonly suggested: boolean
  }
) {
  return (
    <div className="sheet-current">
      <div id="sheet-day" role="status" tabIndex={-1}>
        <strong>{sample ? "Sample day" : "Imported roster"} · Participants: {count}</strong>
        <small>Eastern time (ET) · {suggested ? "Fictional assignments" : "Fictional data only"}</small>
      </div>
      <Button id="import-roster" onClick={open} type="button" variant="low-emphasis">Import roster</Button>
      {!sample && <RestoreSample restore={restore} />}
    </div>
  )
}

function Templates({ onsite }: { readonly onsite: boolean }) {
  const [notice, setNotice] = useState("")
  function download(format: Format) {
    setNotice("Preparing template…")
    void downloadTemplate(format, onsite).then(() => {
      setNotice("Download started. Choose the downloaded file above to preview its six participants.")
    }).catch(() => {
      setNotice("Template download failed. Try again or choose the other format.")
    })
  }
  return (
    <section className="sheet-downloads">
      <Stack gap="sm">
        <Heading level={2}>Need an example?</Heading>
        <Text>
          These templates include six fictional participants with{" "}
          {onsite ? "counseling groups" : "routes, destinations"}{" "}
          and start times. You can also use your own column names.
        </Text>
        <div className="mini-actions">
          <Button
            onClick={() => {
              download("xlsx")
            }}
            type="button"
            variant="outline"
          >
            Download Excel
          </Button>
          <Button
            onClick={() => {
              download("csv")
            }}
            type="button"
            variant="outline"
          >
            Download CSV
          </Button>
        </div>
        <div role="status">{notice}</div>
      </Stack>
    </section>
  )
}
