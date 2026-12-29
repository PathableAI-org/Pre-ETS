# Operations expectations

This folder holds [operations expectations](../../GLOSSARY.md), the requirements with the Operations classification, as
[Operator needs](../requirements/README.md#operator-needs) describes.

- **Pre-ETS rules:** the [planning file's Operations classification](../../.agents/planning.md#operations) owns the
  folder, layout, ID format, areas, template and extra rules.
- **How to write one:** the `requirements` plugin's `operations-writing` skill, with its format and example, holds what
  differs from any other requirement. The plugin's `requirement-writing` skill holds the rest.
- **Workflow:** the `requirements` plugin's `write-requirement` skill leads one change to a pull request, and its
  `requirements-reviewer` agent reviews it with a clean context.
- **Planning by interview:** the [Requirement plan](../../.agents/planning.md#requirement) seeds the grilling.
- **Template:** [templates/expectation.md](templates/expectation.md).
