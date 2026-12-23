// The workspace's own settings, read from the test runner's environment. None reaches the application.

import { fileURLToPath } from "node:url"

import { defaultStartCommand } from "./application.ts"

export const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url))

export const startCommand = process.env.ACCEPTANCE_START_COMMAND ?? defaultStartCommand

const readDeadline = (value: string) => {
  const milliseconds = Number(value)
  if (!Number.isInteger(milliseconds) || milliseconds <= 0) {
    throw new Error("ACCEPTANCE_START_DEADLINE_MS must be a positive whole number of milliseconds")
  }
  return milliseconds
}

export const startDeadlineMs = readDeadline(process.env.ACCEPTANCE_START_DEADLINE_MS ?? "60000")
