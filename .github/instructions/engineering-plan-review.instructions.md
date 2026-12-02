---
applyTo: "specs/**/plan.md,specs/**/contracts/**,specs/**/research.md,specs/**/data-model.md,specs/**/quickstart.md"
---

# Engineering plan review

Review the architecture and contract decision. The approved `spec.md` and `verification.md` are the feature
contract. Use [Spec Kit features](../../docs/engineering/spec-kit-features.md).

- Check whether each affected responsibility is preserved, extended, subdivided, extracted, or promoted, and whether
  every new abstraction has a current consumer.
- Check public TypeScript and Effect contracts, error ownership, consumer-inward types, compatibility, and the
  Next.js boundary.
- Check that module evidence names a claim, a meaningful violation, and a boundary. Do not demand executed results
  in a plan review. `quickstart.md` at this phase is the planned execution mapping.
- Check that `contracts/telemetry.md` gives every telemetry-channel observation in `verification.md` a signal and a
  verifier query, follows the
  [verification telemetry conventions](../../docs/observability.md#verification-telemetry-conventions), and emits no
  forbidden data class. A fact that cannot be emitted safely needs another stated way to verify it.
- Check the slices: one decision each, within the size rule in git-workflow.md (about 10 counted files, about 20 at most) or a stated reason, and vertical, as the
  [Git workflow](../../docs/engineering/git-workflow.md#git-and-pull-request-workflow) sizes a pull request. Check that every claim part and
  `quickstart.md` procedure section is assigned to a slice, and that each slice's sections run on that slice's head
  without later slices' work.
- Do not redefine acceptance criteria, delivery scope, or accepted requirements.
- If the diff only records execution results in `quickstart.md`, review those results as evidence rather than as a
  new architecture decision.
- Check the pull request body opens with
  [Decisions for the reviewer](../../docs/engineering/git-workflow.md#decisions-for-the-reviewer) and that it is
  honest: every tradeoff between options, accepted limitation, and technical choice left open recorded further down
  the body appears there. Flag `None` when the body records any of them.
- Check the pull request has a [Risk section](../../docs/engineering/git-workflow.md#recording-and-changing-risk) and
  that the plan's evidence matches it: the plan has `contracts/telemetry.md` exactly when `verification.md` has a claim
  whose channel is server or browser telemetry, and every slice that is verifier-required work plans a verifier run
  ([Spec Kit features](../../docs/engineering/spec-kit-features.md)).
