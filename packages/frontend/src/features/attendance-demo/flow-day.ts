import { guessColumns, makeDraft } from "./sheet-draft.ts"
import { onsiteTemplate, previewRoster, type SheetParticipant } from "./sheet-roster.ts"

export const steps = ["Arrival", "Group", "Work", "Departure"] as const
export type Step = typeof steps[number]

const desk = ["Renee · Front desk", "Sam · Front desk"] as const
export const checkpoints = {
  Arrival: {
    action: "Check in",
    guide: "Check people in as they arrive on site.",
    offset: -10,
    staff: desk,
    status: "Checked in"
  },
  Departure: {
    action: "Check out",
    guide: "Check people out when they leave the property.",
    offset: 120,
    staff: desk,
    status: "Checked out"
  },
  Group: {
    action: "Mark present",
    guide: "Mark participants present as they join group counseling.",
    offset: 0,
    staff: ["Alex · Counselor", "Dana · Counselor"],
    status: "Present at group counseling"
  },
  Work: {
    action: "Mark at work",
    guide: "Verify attendance when participants start work.",
    offset: 60,
    staff: ["Jordan · Job coach", "Casey · Job coach"],
    status: "At work"
  }
} as const

export interface FlowEntry {
  readonly at: null | number
  readonly staff: string
  readonly step: Step
  readonly undoneBy?: Recording | undefined
}

export interface FlowRow {
  readonly history: readonly FlowEntry[]
  readonly person: SheetParticipant
}

export interface Recording {
  readonly at: number
  readonly staff: string
}

export function activeEntries({ history }: FlowRow): readonly FlowEntry[] {
  return history.filter((entry) => !entry.undoneBy)
}

export function canRecord(row: FlowRow, step: Step): boolean {
  const completed = activeEntries(row).map((entry) => entry.step)
  if (completed.includes("Departure") || completed.includes(step)) return false
  return step === "Arrival" || completed.includes("Arrival")
}

export function changeFlow(row: FlowRow, action: "Undo" | Step, recording: Recording): FlowRow {
  if (action === "Undo") {
    const latest = activeEntries(row).at(-1)
    const history = row.history.map((entry) => entry === latest ? { ...entry, undoneBy: recording } : entry)
    return { ...row, history }
  }
  if (!canRecord(row, action)) return row
  return { ...row, history: [...row.history, { ...recording, step: action }] }
}

export function checkpointMinute(person: SheetParticipant, step: Step): number {
  return Math.min(1439, Math.max(0, person.scheduledMinute + checkpoints[step].offset))
}

export function initialFlow(sample: boolean): readonly FlowRow[] {
  if (!sample) return []
  const mapping = guessColumns(onsiteTemplate[0] ?? [], true)
  const { people } = previewRoster(makeDraft(onsiteTemplate, mapping, 1, true))
  // Leave Riley ready to walk through every step, with examples of the other stages below.
  const progress = [0, 1, 2, 3, 4, 0]
  return people.map((person, index) => ({
    history: steps.slice(0, progress[index]).map((step) => ({ at: null, staff: checkpoints[step].staff[0], step })),
    person
  }))
}
