# Models and effort

Read this when you start a lookup or a role as a `general-purpose` fallback, or when a result shows a role missed: a check
failure, a blocking finding or failed claim in implementer code, or a failed subagent run.

## Roles

This table records each role's model and effort. Plugin agent frontmatter sets them for the implementer and the code,
scope and comment reviewers (`pathable-engineering`) and for the formal-specs reviewers and their blind readers
(`formal-specs`), and these rows mirror it: check them against the plugin when it updates, and change one only through
the profile's `models` key. Pre-ETS's agents in `.claude/agents/` carry the others in their frontmatter; change a row
and its definition together.

| Role                                                               | Model                                                                     | Effort   | Steps up                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| Lead                                                               | `claude-opus-5-5`                                                         | `medium` | No; a person sets it, from [intake](intake.md)'s recommendation               |
| Implementer                                                        | `sonnet` (`claude-sonnet-5-5`)                                            | `low`    | On a [failed round](#which-roles-step-up), effort only: `medium`, then `high` |
| Checker                                                            | `sonnet` (`claude-sonnet-5-5`)                                            | `medium` | When a run [did too little](#which-roles-step-up), once, to `high`            |
| Code, scope, formal-specs, security, architecture and UX reviewers | `opus` (`claude-opus-5-5`)                                                | `high`   | No; [fixed](#which-roles-step-up)                                             |
| Comment reviewer                                                   | `sonnet` (`claude-sonnet-5-5`)                                            | `medium` | No; [fixed](#which-roles-step-up)                                             |
| Blind readers                                                      | `opus` (`claude-opus-5-5`)                                                | `medium` | No; [fixed](#which-roles-step-up)                                             |
| Verifier                                                           | `opus` (`claude-opus-5-5`)                                                | `medium` | When a run [did too little](#which-roles-step-up), once, to `high`            |
| Lookups                                                            | `claude-haiku-5-5`, or `claude-sonnet-5-5` when the lookup needs judgment | `low`    | No                                                                            |
| Drift review, guidance retrospective                               | `claude-opus-5-5`                                                         | `high`   | No                                                                            |

Set effort explicitly. `claude-opus-5-5` defaults to `medium`. A person starts the lead session at its row:
`claude --model claude-opus-5-5 --effort medium`, or the model and effort pickers in the app.

## Stepping up

Raise a role that starts low only when a result shows it needs more. The table applies to every role that steps up: the
implementer, the checker and the verifier, though its last row is the implementer's only. First ask why the result
missed, because the answer decides what to change:

| Cause               | What it looks like                                                                                   | What you change                    |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------- |
| The brief was wrong | Missing context, an unclear task, the wrong files named, the build left out                          | The brief or request; nothing else |
| It did too little   | Skipped a file, skipped the build, stopped early, ignored a rule the brief stated                    | Effort, one step                   |
| It knew too little  | The wrong approach, a misunderstanding of the system, the same mistake again after effort was raised | You take the task back             |

For the implementer there is no model step. Rewrite a brief that was wrong, raise effort for too little, and end the
ladder for too little knowledge.

A run that errors or returns no usable reply shows none of these causes: it says nothing about the role's setting. Rerun
it at the same setting, for every role. A cause in the environment, such as the agent type loading the branch's
definition, is fixed there, not with effort.

## Which roles step up

- **The implementer** steps up on a failed round: a blocking finding or a failed claim in code it wrote, or the same
  check failure surviving two of its fixes, which moves it on its next run in the same round. A different finding in
  each round, or a check failure it fixes, is ordinary work and does not count.
- **The checker** steps up only when a run did too little: it reports a procedure step it did not run, or stops before
  the procedure ends. A failed procedure step is a result about the code. It steps up once, to `high`, on the next
  checker you start.
- **The verifier** steps up only when a run did too little: it leaves a claim or a procedure step unobserved, or
  reports a claim without the evidence its channel names. A failing claim, or a head that does not build, is a result
  about the code. It steps up once, to `high`.
- **The reviewers** (code, scope, comment, formal-specs, security, architecture and UX) and the blind readers never
  change.

## The ladder

For the implementer, within the three rounds before the [stop point](SKILL.md#stop-points). Each step-up moves it one
rung, so it can reach the ceiling before review round 3:

1. **First rung:** its row, `sonnet` at `low`.
2. **Second rung:** `sonnet` at `medium`.
3. **Third rung:** `sonnet` at `high`, the ceiling.
4. **Past the ceiling:** you take the task back, and the [stop points](SKILL.md#stop-points) apply.

The checker and the verifier take their one step on the next run of the same round. Never step a role down within a
task.

Set a step with the Agent tool's `model` and `effort` parameters, which override the definition for that run. This
section allows those parameters, and only for the roles and steps above. Write each step in your round summary and in
the [Evidence section](pull-request.md#evidence-section), for example
`Step-up: implementer, round 2, did too little (skipped a file the brief named), sonnet/low → sonnet/medium`.
