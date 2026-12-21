import { notFound } from "next/navigation"

import { AttendanceFlow } from "../../../../features/attendance-demo.ts"

export const dynamic = "force-dynamic"

export default function EmptyFlowPage() {
  if (process.env.NODE_ENV !== "development") notFound()
  return <AttendanceFlow sample={false} />
}
