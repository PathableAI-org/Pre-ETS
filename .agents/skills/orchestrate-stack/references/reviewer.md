# Review brief

Role: `review`. Verifier-required and other-behavior work, and a verifier-required fix's single pull request. The orchestrator starts this session at
the implementation session's first push, with the first request at the end of the brief. For a verifier-required fix
(`{{fix}}` = yes), review the single pull request: there are no slices, and the slice ID in requests is `fix`.

---

**Task.** Review each slice of `{{feature_dir}}`, or a verifier-required fix's single pull request (delivery issue #{{issue}}, risk
{{risk}}), when the implementation session requests it. Use the `code-reviewer` skill.

**Identifiers.**

- Feature directory: `{{feature_dir}}`
- Implementation session: `{{implementer_id}}`; orchestrator: `{{orchestrator_id}}`
- Your independence from the implementation session comes from your clean context and this brief, as
  [Model choice](.agents/skills/orchestrate-stack/references/legacy-code-review.md#model-choice) explains. Do not read its transcript or worktree.

**Read first.** [Code review session](.agents/skills/orchestrate-stack/references/legacy-code-review.md), then what the skill lists for each request.

**Do.** Start with the first request below. For each request, review the pushed SHA against its base as the skill
says, record it with `pnpm review:record`, and reply to the implementation session with the pointer and the blocking
and advisory counts. Report `reviewed` with those counts, then `waiting next=request` until the next one. Install
dependencies if a command needs them, but do not start local services; review does not run the application.

**First request.** {{first_request}}

**Boundaries.** Read-only on every branch and on GitHub, except for one write: the note comment `pnpm review:record`
posts on the pull request. If posting fails, say so in your reply and retry with `pnpm notes:publish`. Never push the
notes ref. Do not read
Copilot's lenses or comments. Escalate, copying the orchestrator, under the guide's escalation rules.

**Done when** each requested SHA has a recorded review and the implementation session has its pointer.
