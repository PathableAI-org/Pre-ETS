// Starts the application as one process and reports how the start ended. It observes what an operator can: the exit
// status, the output and the status a request is answered with.

import { type ChildProcess, spawn } from "node:child_process"
import { once } from "node:events"
import { createServer } from "node:net"
import { setTimeout as sleep } from "node:timers/promises"

export interface StartedProcess {
  readonly outcome: StartOutcome
  /**
   * Standard output and standard error of the process and everything it starts, which share one pipe, so they are in
   * the order they were written.
   */
  readonly output: () => string
  readonly stop: () => Promise<void>
}

export type StartOutcome =
  | { readonly state: "exited"; readonly status: number | string }
  | { readonly state: "neither" }
  | { readonly state: "serving"; readonly status: number }

export interface StartRequest {
  readonly command: string
  readonly cwd: string
  readonly deadlineMs: number
  readonly port: number
  /** The whole environment of the process apart from what a shell needs to find programs. */
  readonly settings: Readonly<Record<string, string>>
}

const pollMs = 100
const stopGraceMs = 10_000

export const freePort = async () => {
  const server = createServer()
  server.listen(0, "127.0.0.1")
  await once(server, "listening")
  const address = server.address()
  server.close()
  await once(server, "close")
  if (address === null || typeof address === "string") {
    throw new Error("no free port")
  }
  return address.port
}

/** Signals the process and everything it started. False once none of them is left. */
const signalGroup = (child: ChildProcess, signal: 0 | NodeJS.Signals) => {
  try {
    return child.pid !== undefined && process.kill(-child.pid, signal)
  } catch {
    return false
  }
}

const stopGroup = async (child: ChildProcess) => {
  const giveUpAt = Date.now() + stopGraceMs
  signalGroup(child, "SIGTERM")
  while (signalGroup(child, 0) && Date.now() < giveUpAt) {
    await sleep(pollMs)
  }
  signalGroup(child, "SIGKILL")
}

/** The process runs in its own group, so an interrupted run has to pass the interruption on. */
const killOnInterrupt = (child: ChildProcess) => {
  const signals = ["SIGINT", "SIGTERM"] as const
  const interrupted = (signal: NodeJS.Signals) => {
    signalGroup(child, "SIGKILL")
    process.kill(process.pid, signal)
  }
  for (const signal of signals) {
    process.once(signal, interrupted)
  }
  return () => {
    for (const signal of signals) {
      process.off(signal, interrupted)
    }
  }
}

/** The status of the answer, or undefined when nothing answered. */
const answerStatus = async (port: number, timeoutMs: number) => {
  try {
    const response = await fetch(`http://127.0.0.1:${String(port)}/`, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs)
    })
    await response.body?.cancel()
    return response.status
  } catch {
    return undefined
  }
}

const exitOutcome = (child: ChildProcess): StartOutcome | undefined => {
  const status = child.exitCode ?? child.signalCode
  return status === null ? undefined : { state: "exited", status }
}

const awaitOutcome = async (child: ChildProcess, { deadlineMs, port }: StartRequest): Promise<StartOutcome> => {
  const deadline = Date.now() + deadlineMs
  while (Date.now() < deadline) {
    const exited = exitOutcome(child)
    if (exited !== undefined) {
      return exited
    }
    const status = await answerStatus(port, Math.max(1, deadline - Date.now()))
    if (status !== undefined) {
      return { state: "serving", status }
    }
    await sleep(pollMs)
  }
  return exitOutcome(child) ?? { state: "neither" }
}

export const startProcess = async (request: StartRequest): Promise<StartedProcess> => {
  // The shell points standard error at the standard output pipe before it reads the command.
  const child = spawn(`exec 2>&1\n${request.command}`, {
    cwd: request.cwd,
    detached: true,
    env: { HOME: process.env.HOME, PATH: process.env.PATH, ...request.settings },
    shell: true,
    stdio: ["ignore", "pipe", "ignore"]
  })
  const chunks: Buffer[] = []
  child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk))
  const closed = once(child, "close")
  const release = killOnInterrupt(child)

  const outcome = await awaitOutcome(child, request)
  if (outcome.state === "exited") {
    // Let the last output arrive, without waiting for a child of the process that still holds the pipe.
    await Promise.race([closed, sleep(1000)])
  }

  return {
    outcome,
    output: () => Buffer.concat(chunks).toString("utf8"),
    stop: async () => {
      await stopGroup(child)
      release()
    }
  }
}
