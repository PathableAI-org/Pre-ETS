import { guessColumns, makeDraft } from "./sheet-draft.ts"
import { onsiteTemplate, previewRoster, type SheetParticipant } from "./sheet-roster.ts"

export const steps = ["Arrival", "Group", "Work", "Departure"] as const
export type Step = typeof steps[number]

const desk = "Renee · Front desk"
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
    staff: "Alex · Counselor",
    status: "Present at group counseling"
  },
  Work: {
    action: "Mark at work",
    guide: "Verify attendance when participants start work.",
    offset: 60,
    staff: "Jordan · Job coach",
    status: "At work"
  }
} as const

export interface FlowRow {
  readonly history: readonly Step[]
  readonly person: SheetParticipant
}

export function canRecord({ history }: FlowRow, step: Step): boolean {
  if (history.includes("Departure")) return false
  if (step === "Departure") return history.includes("Arrival")
  return steps[history.length] === step
}

export function changeFlow(row: FlowRow, action: "Undo" | Step): FlowRow {
  if (action === "Undo") return { ...row, history: row.history.slice(0, -1) }
  return canRecord(row, action) ? { ...row, history: [...row.history, action] } : row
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
  return people.map((person, index) => ({ history: steps.slice(0, progress[index]), person }))
}
