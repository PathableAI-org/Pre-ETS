import { notFound } from "next/navigation"

import { MinimalAttendance } from "../../../features/attendance-demo.ts"

export const dynamic = "force-dynamic"

export default function MinimalAttendancePage() {
  if (process.env.NODE_ENV !== "development") notFound()
  return <MinimalAttendance />
}
