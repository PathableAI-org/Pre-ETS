# Operations expectations

This folder holds [operations expectations](../../GLOSSARY.md), which serve requirements as
[Operator needs](../requirements/README.md#operator-needs) describes.

- **Pre-ETS rules:** the [planning file's Operations section](../../.agents/planning.md#operations) owns the root,
  layout, ID format, areas, template, retired folder and extra rules.
- **How to write one:** the `formal-specs` plugin's `operations-writing` skill, with its format and example, holds the
  method. It reuses the requirement format and lifecycle from the `formal-specs` plugin's `requirement-writing` skill.
- **Workflow:** the `formal-specs` plugin's `write-operations-expectation` skill leads one change to a pull request, and
  its `operations-reviewer` agent reviews it with a clean context.
- **Planning by interview:** the [Operations expectation plan](../../.agents/planning.md#operations-expectation) seeds
  the grilling.
- **Template:** [templates/expectation.md](templates/expectation.md).
