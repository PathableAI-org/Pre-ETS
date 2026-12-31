const demoOnly = process.env.NODE_ENV === "development" && process.env.PREETS_DEMO_ONLY === "true"

export const register = async (): Promise<void> => {
  // Explicit local demo mode has no session/Redis dependency; normal startup is unchanged.
  if (
    process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build" ||
    demoOnly
  ) return
  const runtime = await import("@pathableai/pre-ets-frontend-services")
  await runtime.startProductionRuntime()
}
