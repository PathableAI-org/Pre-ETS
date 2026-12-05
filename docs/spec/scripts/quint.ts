import { spawn, spawnSync } from "node:child_process"
import { tmpdir } from "node:os"

const quintBin = new URL("../node_modules/.bin/quint", import.meta.url).pathname

export interface QuintOutcome {
  readonly output: string
  readonly status: null | number
  readonly timedOut: boolean
}

export const runQuint = (args: readonly string[]): QuintOutcome => {
  const result = spawnSync(quintBin, [...args], { cwd: tmpdir(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  return { output: `${result.stdout}\n${result.stderr}`, status: result.status, timedOut: false }
}

/** Runs quint in its own process group and kills the whole group when the timeout passes. */
export const runQuintWithTimeout = (args: readonly string[], seconds: number): Promise<QuintOutcome> =>
  runWithTimeout(quintBin, args, seconds, tmpdir())

/** Runs a command in its own process group and kills the whole group when the timeout passes. */
export const runWithTimeout = (
  command: string,
  args: readonly string[],
  seconds: number,
  cwd: string
): Promise<QuintOutcome> =>
  new Promise((resolvePromise) => {
    const child = spawn(command, [...args], { cwd, detached: true, stdio: ["ignore", "pipe", "pipe"] })
    let output = ""
    let timedOut = false
    const collect = (chunk: Buffer): void => {
      output += chunk.toString()
    }
    child.stdout.on("data", collect)
    child.stderr.on("data", collect)
    const killGroup = (): void => {
      if (child.pid !== undefined) {
        try {
          process.kill(-child.pid, "SIGKILL")
        } catch {
          // The group already ended.
        }
      }
    }
    const onSignal = (signal: NodeJS.Signals): void => {
      killGroup()
      process.exit(signal === "SIGINT" ? 130 : 143)
    }
    process.on("SIGINT", onSignal)
    process.on("SIGTERM", onSignal)
    process.on("exit", killGroup)
    const timer = setTimeout(() => {
      timedOut = true
      killGroup()
    }, seconds * 1000)
    child.on("close", (status) => {
      clearTimeout(timer)
      process.off("SIGINT", onSignal)
      process.off("SIGTERM", onSignal)
      process.off("exit", killGroup)
      resolvePromise({ output, status, timedOut })
    })
  })

/** The most telling line of Quint output: the first error line, else the last non-empty line. */
export const summarize = (output: string): string => {
  const lines = output.split("\n").map((line) => line.trim()).filter((line) => line !== "")
  const line = lines.find((candidate) => /^(error|Error)/.test(candidate)) ?? lines.at(-1) ?? "no output"
  return line.slice(0, 300)
}
