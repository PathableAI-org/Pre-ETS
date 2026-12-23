import rootConfig from "../../lint-staged.config.js"
import { effectLintStaged } from "../../lint/effect-diagnostics.ts"

export default effectLintStaged(rootConfig)
