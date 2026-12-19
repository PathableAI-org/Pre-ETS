import { Heading, Stack, Surface, Text } from "@pathableai/react"
import { useId } from "react"

import {
  arrivalStatus,
  attendanceStatus,
  type DemoEvent,
  type DemoState,
  eventLabel,
  exceptions,
  type Participant,
  timeLabel,
  transportStatus
} from "./model.ts"

const palettes = [
  ["#e5b18f", "#3c302c", "#657a89"],
  ["#b97959", "#252329", "#778269"],
  ["#bb8968", "#302928", "#8b6b83"],
  ["#d7a278", "#4a302a", "#527679"],
  ["#a76f51", "#242121", "#9c785e"],
  ["#cd9675", "#3b3130", "#68858a"],
  ["#8e6249", "#292026", "#876982"],
  ["#d4a987", "#433028", "#688674"]
] as const

export function History({ person, state }: { readonly person: Participant; readonly state: DemoState }) {
  const history = state.events.filter((event) => event.participantId === person.id)
    .sort((a, b) => a.minute - b.minute || a.id - b.id)
  const issues = exceptions(state, person)
  return (
    <Stack gap="md">
      <div className="attendance-demo-person">
        <Portrait person={person} />
        <Heading level={3}>{person.name}</Heading>
      </div>
      <Text>Destination: {person.destinationName} at {timeLabel(person.scheduledMinute)}</Text>
      <Text>Transportation: {transportStatus(state, person)} · Arrival: {arrivalStatus(state, person)}</Text>
      <Text>Attendance: {attendanceStatus(state, person)}</Text>
      {issues.map((issue) => <Status key={issue} tone="warn">{issue}</Status>)}
      <Heading level={4}>Chronological record</Heading>
      <ol className="attendance-demo-history">
        {history.map((event) => <HistoryItem event={event} key={event.id} />)}
      </ol>
    </Stack>
  )
}

export function Metric({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <Surface as="div" className="attendance-demo-metric">
      <strong>{value}</strong>
      <Text>{label}</Text>
    </Surface>
  )
}

export function PersonIdentity({ person }: { readonly person: Participant }) {
  return (
    <div className="attendance-demo-person">
      <Portrait person={person} />
      <div>
        <strong>{person.name}</strong>
        <Text variant="small">{person.destinationName} · {timeLabel(person.scheduledMinute)}</Text>
      </div>
    </div>
  )
}

export function Portrait(
  { person, size = "small" }: { readonly person: Participant; readonly size?: "large" | "small" }
) {
  const [skin, hair, shirt] = palettes[(person.id - 1) % palettes.length] ?? palettes[0]
  const gradientId = useId()
  const hairlines = [
    "M24 45 Q24 13 50 15 Q76 13 76 45 Q58 37 47 27 Q39 40 24 45",
    "M24 44 Q18 34 23 28 Q21 17 32 18 Q42 5 51 13 Q66 6 69 20 Q84 23 76 44 L69 31 Q46 37 30 30 Z",
    "M24 46 Q19 12 50 13 Q80 10 76 44 L67 30 Q49 19 32 32 Z",
    "M24 46 Q24 12 50 13 Q76 10 76 47 Q72 37 62 26 Q48 42 24 46",
    "M24 47 Q13 10 42 12 Q73 2 76 45 L63 34 L58 38 L44 31 L32 37 Z"
  ]
  return (
    <svg
      aria-hidden="true"
      className={`attendance-demo-portrait attendance-demo-portrait--${size}`}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradientId} x2="1" y2="1">
          <stop stopColor="#e2e8ed" />
          <stop offset="1" stopColor="#b9cbd3" />
        </linearGradient>
      </defs>
      <rect fill={`url(#${gradientId})`} height="100" width="100" />
      <ellipse cx="50" cy="108" fill={shirt} rx="46" ry="37" />
      {person.id % 3 === 1 && <path d="M18 78 Q8 8 50 11 Q92 7 82 78 Z" fill={hair} />}
      <rect fill={skin} height="25" rx="10" width="20" x="40" y="61" />
      <ellipse cx="50" cy="49" fill={skin} rx="25" ry="29" />
      <path d={hairlines[person.id % hairlines.length]} fill={hair} />
      <path d="M34 45 Q39 42 45 45 M55 45 Q61 42 66 45" fill="none" stroke={hair} strokeWidth="2" />
      <path d="M50 50 L47 58 L52 59" fill="none" stroke="#653927" strokeOpacity=".45" />
      <circle cx="41" cy="50" fill="#2a2726" r="1.7" />
      <circle cx="59" cy="50" fill="#2a2726" r="1.7" />
      {person.id % 4 === 0 && (
        <g fill="none" stroke="#233643" strokeWidth="1.8">
          <circle cx="39" cy="50" r="8" />
          <circle cx="61" cy="50" r="8" />
          <path d="M47 49 H53" />
        </g>
      )}
      <path d="M45 65 Q50 68 55 65" fill="none" stroke="#633f3b" strokeLinecap="round" strokeWidth="2" />
    </svg>
  )
}

export function SectionTitle({ description, title }: { readonly description: string; readonly title: string }) {
  return (
    <Stack gap="sm">
      <Heading level={2}>{title}</Heading>
      <Text>{description}</Text>
    </Stack>
  )
}

export function Status(
  { children, tone = "neutral" }: { readonly children: string; readonly tone?: "good" | "neutral" | "warn" }
) {
  return <span className={`attendance-demo-status attendance-demo-status--${tone}`}>{children}</span>
}

function HistoryItem({ event }: { readonly event: DemoEvent }) {
  return (
    <li>
      <strong>{timeLabel(event.minute)} · {eventLabel(event.kind)}</strong>
      {event.detail && <Text variant="small">{event.detail}</Text>}
      <Text variant="small">Recorded by {event.staff}</Text>
    </li>
  )
}
