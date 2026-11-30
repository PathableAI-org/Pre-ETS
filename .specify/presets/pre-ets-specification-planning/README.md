# Pre-ETS specification and planning preset

This project-owned preset adapts the upstream Spec Kit specification, clarification,
planning, task, implementation, constitution, and checklist commands without editing their generated
core files.

It establishes this flow:

1. One authorized GitHub delivery issue is the feature input.
2. Accepted requirements on `origin/main`, the reviewed delivery plan, and the issue
   remain read-only authorities.
3. Specification produces an implementation-independent `spec.md` and
   `verification.md`. Each claim names the observation that distinguishes it and
   its evidence channel.
4. Planning proceeds through module architecture, public contracts and type
   signatures, contract evidence, private implementation architecture, feature
   verification integration, the verification telemetry contract in
   `contracts/telemetry.md` (created only when a claim uses a server or browser telemetry channel), then implementation slices.
5. Task generation consumes feature verification, module contracts, and the
   telemetry contract (only when one exists), grouped by slice; each slice runs as its own loop task. The person runs task generation outside
   the loop, on the first implementation branch.
6. Implementation runs one slice per loop task: the implementer resolves the slice
   from the branch name and executes only that slice's tasks; the lead counts files
   by the size rule, verifies, and pushes one pull request.
7. Specification, plan, and each implementation slice are separate pull requests,
   reviewed as described in `docs/engineering/git-workflow.md`
   ([Spec Kit features](../../../docs/engineering/git-workflow.md#spec-kit-features))
   and `docs/engineering/verification-harness.md`. The person authors the
   specification and plan outside the loop.

The preset composes with upstream commands through `wrap` and with upstream document
templates through `append`. Upstream command and template improvements therefore remain
part of the effective artifacts after Spec Kit upgrades.

The composed template resolver requires PyYAML. Preset commands invoke it through
`uv run --with pyyaml==6.0.3 -- ...` so the dependency is isolated from the product workspaces
and does not require a machine-global Python installation.

The installed package lives under
`.specify/presets/pre-ets-specification-planning/`. The Spec Kit registry and rendered
Codex skills are CLI-managed outputs and should be refreshed through the Spec Kit CLI,
not hand-edited.
