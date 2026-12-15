# Engineering guides

These guides are for people learning how Pre-ETS works. Each explains what part of the way the repository is built is,
and why it is that way. None of them owns a rule: agents follow the agent-facing guidance each guide names at its top,
and where a guide and that guidance disagree, the guidance wins. Agents do not read these guides by default, and no
file outside this folder links into it.

## Delivery

- [Orchestration](orchestration.md): why each change goes through one lead, an implementer, independent reviewers and
  a person's approval.
- [Git and pull request workflow](git-workflow.md): the reasons behind the risk axes, stacks, merge timing and the pull
  request's Evidence section.
- [Code review](code-review.md): what the code reviewer looks for that tools cannot check.
- [Drift review](drift-review.md): how a scheduled review finds slow decay that per-change checks miss.
- [Guidance retrospective](guidance-retrospective.md): why recurring defects across many tasks lead to changes in the
  guidance agents follow.

## Verification

- [Verification principles](verification-principles.md): how Pre-ETS applies PathAble's shared verification
  principles.
- [Verification harness](verification-harness.md): why telemetry follows verification and why verification scales with
  risk.
- [Testing as evidence](testing/README.md): why a test is evidence for a claim someone depends on, and when a property
  test is worth writing.
- [Requirements-backed BDD](testing/requirements-bdd.md): what requirements BDD scenarios are and why they exist.

## Code

- [Coding conventions](coding-conventions.md): why the conventions exist and what each one protects.
- [Effect guidance](effect-guidance.md): why Pre-ETS uses Effect and designs from the consumer inward.
- [Fallow during development](fallow.md): what the Fallow checks answer and why the repository runs them.
