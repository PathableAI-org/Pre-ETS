// Matches every step of the features to a definition and starts nothing. Cucumber's own dry run reports a step with no
// definition and still exits 0, so this reads the step results and fails. Given feature paths, it checks those alone.

import { loadConfiguration, runCucumber } from "@cucumber/cucumber/api"

const { runConfiguration } = await loadConfiguration({ file: "cucumber.mjs" })
const paths = process.argv.slice(2)
if (paths.length > 0) {
  runConfiguration.sources.paths = paths
}
runConfiguration.runtime.dryRun = true
runConfiguration.formats = { ...runConfiguration.formats, files: {}, stdout: "summary" }

const unmatched: string[] = []
const { success } = await runCucumber(runConfiguration, {}, (envelope) => {
  const status = String(envelope.testStepFinished?.testStepResult.status)
  if (status === "UNDEFINED" || status === "AMBIGUOUS") {
    unmatched.push(status)
  }
})
process.exitCode = success && unmatched.length === 0 ? 0 : 1
