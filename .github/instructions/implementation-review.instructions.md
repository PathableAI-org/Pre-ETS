---
applyTo: "packages/**,tests/**,e2e/**,features/**,specs/**/tasks.md,specs/**/quickstart.md"
---

# Implementation review

Review the implementation against the approved specification and engineering plan. Use
[Git and pull request workflow](../../docs/engineering/git-workflow.md#review), the constitution, and
[Testing as evidence](../../docs/engineering/testing/README.md).

- Check correctness, public-contract compatibility, meaningful tests, security constraints, and stated limitations.
- In Effect workspaces, apply [Errors and identifiers](../../docs/engineering/effect-guidance.md#errors-and-identifiers).
  Lint cannot see two of its rules: a service error that carries an HTTP status or another transport detail, and an
  untagged wrapper error where a tagged `reason` union belongs. Check for both.
- In Effect workspaces, flag file, request, or stored content routed through a `ConfigProvider` or `Config` recipe
  instead of being read and decoded with Schema. Also flag a failure classified by string matching on a cause,
  including when the matching is wrapped in a helper that lint does not see. Flag hand-written type checks on
  untrusted input where a Schema of the accepted shapes belongs. Flag a sync decoder bound outside a generator and
  called inside one. See
  [Validation, errors, and runtime checks](../../docs/engineering/effect-guidance.md#validation-errors-and-runtime-checks).
- In Effect workspaces, flag a retry written as self-recursion with a counter instead of `Effect.retry`, and a
  production module object exported only so tests can patch it with `vi.spyOn`; see
  [Resources, time, and existing application code](../../docs/engineering/effect-guidance.md#resources-time-and-existing-application-code).
- Flag a helper, constant, or type that repeats one already in the workspace or in the package it shares with,
  such as loopback detection, cookie attributes, or cache headers. Flag local annotations that restate an inferred
  type, and ternaries that build two object shapes only to omit an optional property.
- Flag single-use helpers whose only purpose is to lower a complexity score. Ask for a representation that removes
  the branches; see [Fallow](../../docs/engineering/fallow.md#complexity-dead-code-and-type-aware-analysis).
- Flag behavior or signatures that drift from the approved specification or `contracts/modules.md`.
- Flag instrumentation that drifts from `contracts/telemetry.md`, a telemetry attribute or log field in a forbidden
  data class from the
  [verification telemetry conventions](../../docs/observability.md#verification-telemetry-conventions), and durable
  tests that assert telemetry output.
- For a delivery-issue implementation pull request, check the Evidence section against
  [Evidence section](../../.agents/skills/orchestrate/pull-request.md#evidence-section): it carries the findings table and the
  classifier block, and a Claims table when the verifier ran. Flag every claim that is not `established` (for a Spec Kit slice, every assigned claim part, unless
  `verification.md` or `plan.md` approved that limitation for that slice), every
  approved telemetry row that is not `present`, any limitation the pull request introduces, and a pull request well over
  20 counted files without a stated reason
  ([Verification by risk](../../docs/engineering/verification-harness.md#verification-by-risk)).
- A planned `quickstart.md` procedure is not defective because it has not yet been executed. On an implementation
  review, identify evidence the pull request claims but does not show.
- Do not treat a Copilot suggestion as approval to change an accepted requirement, delivery slice, or public contract.
- This phase may update its own feature's `tasks.md` and `quickstart.md`. The
  [Spec Kit artifact scope](spec-artifacts.instructions.md) lens checks every other `specs/` path.
- Check the pull request body opens with
  [Decisions for the reviewer](../../docs/engineering/git-workflow.md#decisions-for-the-reviewer) and that it is
  honest: every `not established` or `blocked` result, accepted limitation, library workaround, change beyond the
  plan's text, substituted observation, and manual check still waiting for a person recorded further down the body
  appears there. Flag `None` when the body records any of them.
- Check the pull request has a [Risk section](../../docs/engineering/git-workflow.md#recording-and-changing-risk) and
  that the evidence matches it. Flag a verifier-required fix without a verification report for the claims it lists,
  or whose report's claim IDs are not the body's numbered claims, a slice with behavior without one, a value below
  the floor the change's paths set in `scripts/risk/risk-paths.json`, and a value above its floor without a reason.
