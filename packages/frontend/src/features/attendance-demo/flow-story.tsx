import { activeEntries, areasFor, checkpoints, type FlowRow, type Staff, type Step, storyCode } from "./flow-day.ts"

interface Cue {
  readonly area: Step
  readonly text: string
}

export function RileyStory({ rows, staff, view }: {
  readonly rows: readonly FlowRow[]
  readonly staff?: Staff | undefined
  readonly view?: "Roster" | Step | undefined
}) {
  const row = rows.find((item) => item.person.code === storyCode)
  if (!row) return null
  const cue = nextCue(row)
  return (
    <aside aria-label="Riley Park walkthrough" className="flow-story">
      <strong>Fictional walkthrough · Riley Park</strong>
      <div role="status">
        {cue
          ? <Direction cue={cue} staff={staff} view={view} />
          : "Riley checked out. Review Riley’s History on the Roster tab, or reset the demo to replay."}
      </div>
    </aside>
  )
}

function Direction({ cue, staff, view }: {
  readonly cue: Cue
  readonly staff: Staff | undefined
  readonly view: "Roster" | Step | undefined
}) {
  const profile = checkpoints[cue.area].staff[0]
  if (!staff) return <>Choose {profile} for {cue.area}. {cue.text}</>
  if (!areasFor(staff).includes(cue.area)) return <>Sign out and choose {profile} for {cue.area}.</>
  if (view !== cue.area) return <>Open {cue.area}. {cue.text}</>
  return <>{cue.text}</>
}

function groupCue(row: FlowRow, group: boolean): Cue {
  const corrected = row.history.some((entry) => entry.step === "Group" && entry.undoneBy)
  if (!group) {
    return {
      area: "Group",
      text: corrected
        ? "Correction saved. Riley has now joined Peer Support. Select Mark present again."
        : "Try correcting a mistake. Select Mark present while Riley is still waiting outside Peer Support."
    }
  }
  if (!corrected) return { area: "Group", text: "That mark was early. Select Undo group beside Riley." }
  return { area: "Work", text: "Riley starts a shift. Select Mark at work." }
}

function nextCue(row: FlowRow): Cue | undefined {
  const completed = activeEntries(row).map((entry) => entry.step)
  if (!completed.length) return { area: "Arrival", text: "Riley arrives for Peer Support. Select Check in." }
  if (completed.includes("Departure")) return undefined
  if (completed.includes("Work")) {
    return { area: "Departure", text: "Riley leaves the site. Select Check out." }
  }
  return groupCue(row, completed.includes("Group"))
}
