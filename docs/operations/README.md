# Operations expectations

An operations expectation is a durable contract with the people who run and change Pre-ETS: operators, on-call, and
developers who deploy it or set it up. It says what they rely on to see, run and recover the system, and names the
requirements it serves. A requirement says what users, API clients and auditors rely on; an operator need is never a
section of a requirement ([Operator needs](../requirements/README.md#operator-needs)).

- **Pre-ETS rules:** the [planning file's Operations section](../../.agents/planning.md#operations) owns the root,
  layout, ID format, areas, template, retired folder and extra rules.
- **How to write one:** the `operations` plugin's `operations-writing` skill, with its format and example, holds the
  method. It reuses the requirement format and lifecycle from the `requirements` plugin.
- **Workflow:** the `operations` plugin's `write-operations-expectation` skill leads one change to a pull request, and
  its `operations-reviewer` agent reviews it with a clean context.
- **Planning by interview:** the [Operations expectation plan](../../.agents/planning.md#operations-expectation) seeds
  the grilling.
- **Template:** [templates/expectation.md](templates/expectation.md).

Merge to `main` is acceptance, as for requirements. The filesystem is the index; this guide keeps no list of
expectations.
