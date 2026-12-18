import { notFound } from "next/navigation"

import { SpreadsheetAttendance } from "../../../features/attendance-demo.ts"

export const dynamic = "force-dynamic"

export default function SpreadsheetPage() {
  if (process.env.NODE_ENV !== "development") notFound()
  return <SpreadsheetAttendance />
}
