import { guessColumns, makeDraft } from "./sheet-draft.ts"
import { onsiteTemplate, previewRoster, type SheetParticipant } from "./sheet-roster.ts"

const steps = ["Arrival", "Group", "Work", "Departure"] as const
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
  readonly staff: Staff
}

export type Staff = typeof checkpoints[Step]["staff"][number]

export const profiles = [...new Set(steps.flatMap((step) => [...checkpoints[step].staff]))]

export function activeEntries({ history }: FlowRow): readonly FlowEntry[] {
  return history.filter((entry) => !entry.undoneBy)
}

export function areasFor(staff: Staff): Step[] {
  return steps.filter((step) => assignedTo(staff, step))
}

export function canRecord(row: FlowRow, step: "Undo" | Step, staff: Staff): boolean {
  const completed = activeEntries(row).map((entry) => entry.step)
  if (step === "Undo") return assignedTo(staff, completed.at(-1))
  if (!assignedTo(staff, step)) return false
  if (!completed.length) return step === "Arrival"
  return !completed.some((item) => item === "Departure" || item === step)
}

export function changeFlow(row: FlowRow, action: "Undo" | Step, recording: Recording): FlowRow {
  if (!canRecord(row, action, recording.staff)) return row
  if (action === "Undo") {
    const latest = activeEntries(row).at(-1)
    const history = row.history.map((entry) => entry === latest ? { ...entry, undoneBy: recording } : entry)
    return { ...row, history }
  }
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

function assignedTo(staff: Staff, step: Step | undefined): boolean {
  return step !== undefined && checkpoints[step].staff.some((name) => name === staff)
}
