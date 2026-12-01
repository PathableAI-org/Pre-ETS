---
applyTo: "specs/**/spec.md,specs/**/verification.md,specs/**/checklists/**"
---

# Specification review

Review as an external stakeholder. Use the linked delivery issue, the accepted requirements on the current main
branch, the reviewed delivery plan, and [Git and pull request workflow](../../docs/engineering/git-workflow.md).

- Check scope, exclusions, behavior, failure conditions, acceptance criteria, and feature-level observability.
- Check that `verification.md` maps each claim to planned evidence, includes an agent-executable manual procedure,
  and keeps planned evidence distinct from executed results.
- Check that each claim names the observation a verifier must make and an evidence channel able to make it, as
  described in [the verification harness](../../docs/engineering/verification-harness.md#telemetry-follows-verification).
  The observation is a fact, not a span or attribute name.
- Flag unsupported behavioral assumptions and unauthorized product decisions.
- Do not request module interfaces, public types, internal algorithms, or runtime composition.
- Do not request edits to accepted requirements or approved delivery plans. Name that owning workflow instead.
- Check the pull request body opens with
  [Decisions for the reviewer](../../docs/engineering/git-workflow.md#decisions-for-the-reviewer) and that it is
  honest: every accepted limitation, open question still needing a decision, and deferred scope recorded further down
  the body appears there. Flag `None` when the body records any of them.
- Check the pull request has a [Risk section](../../docs/engineering/git-workflow.md#recording-and-changing-risk)
  matching the delivery issue's. Flag a value below the floor the classifier's path lists set, and a regulatory
  attribute that omits a linked `Regulatory` or `Security` requirement without a constitution exception. Flag plan artifacts
  (`plan.md`, `contracts/`, `quickstart.md`) in a specification pull request: the specification and plan are always
  separate pull requests ([Spec Kit features](../../docs/engineering/git-workflow.md#spec-kit-features)).
