import type { ReactNode } from "react"

import { notFound } from "next/navigation"

import { DemoShell } from "../../features/attendance-demo.ts"

export const dynamic = "force-dynamic"

export default function DemoLayout({ children }: { readonly children: ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound()
  return <DemoShell>{children}</DemoShell>
}
