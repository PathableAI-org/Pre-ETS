# Git and pull request workflow

This guide is for people. Agents follow the repository's orchestrate extension: its
[risk reference](../../.agents/skills/orchestrate/risk.md) for risk, its
[Git facts](../../.agents/skills/orchestrate/SKILL.md#git-facts) for branches, commits, stacks, review, merge timing
and corrections, and its [pull request reference](../../.agents/skills/orchestrate/pull-request.md) for the pull
request body. When this guide and those disagree, they win.

A pull request should carry one decision a reviewer can accept without also settling an unrelated decision. Line count
is not the measure: a long spec can be easier to review than a short change that mixes product scope, architecture and
implementation. This guide explains why the branch, review and merge conventions are what they are.

## Why risk has axes

Process weight follows risk, and one "high, medium, low" tier hides why a change is risky. The risk matrix separates
the questions a reviewer actually asks:

- **Reversibility.** Can a revert fully undo it? A documentation change can be reverted; dropped data, a sent export or
  an identifier format already in use cannot. One-way changes need evidence before they merge, because nothing after
  the merge can take them back.
- **Blast radius.** How many people does a mistake reach? A defect in one module's internals reaches few; a defect in
  authentication, sessions or tenant resolution reaches every user of every tenant.
- **Data.** What is the worst data the change touches? Personal and health information raise the cost of any mistake,
  and data that only passes through still counts at its highest level.
- **Regulatory.** Which security and regulatory requirements does the change serve? This is an attribute, not an axis:
  it adds scrutiny without pretending a requirement makes data more sensitive.

Each axis has a floor read mechanically from the changed paths, so nobody can talk a change down below what its paths
show. Anyone may raise a value with a reason; no one lowers one. The values decide which reviewers run and whether a
verifier must observe the change. A merged pull request's risk is part of its record, so the guidance retrospective can
read it later. The skill's [risk reference](../../.agents/skills/orchestrate/risk.md) holds the matrix, the floors and
which reviewers each value requires.

## Why stacks need approval

A stack is a chain of pull requests, each targeting the one below it, so each shows its own layer's diff. Stacks are
useful mainly to keep generated or vendored churn out of the change that needs it. They also cost something: merging a
stacked pull request merges every open one below it, so approving one means approving the whole chain. That is why a
stack is used only when a person agrees to it.

## Why merging waits for a person

Passing checks and a clean Copilot review show that nothing obvious is wrong; they do not show that the change is the
one the person wanted. So a person approves every pull request, and the approval names the head it covers: a later
push needs a new approval unless it only brings in the default branch without real conflicts. `main` merges through
GitHub's merge queue, which tests each pull request together with what merged ahead of it before squashing it, so two
changes that pass alone cannot break `main` together. The squash uses the pull request title as the commit subject, so
the title is the durable history and the reasoning lives in the pull request and the documents it changed.

## Why the pull request carries an Evidence section

The pull request is the record of a task. It opens with the decisions the approver must actually make, so a long body
is not approved without being read. Its Evidence section then records every reviewer finding and how it was answered,
the risk the classifier found, the checks that passed, the stops for a person and the choices the lead made without
asking, in a fixed format. The fixed format serves two readers: the approver, who reads one task's decisions in one
place, and the [guidance retrospective](guidance-retrospective.md), which reads many tasks' records to find defects that
keep recurring.

A merged pull request's claims and evidence are a record of that decision, not a living description of the system. What
the system does now is the code together with the requirements, specs and operations expectations.

## Why a visual review page

A change that alters what a user sees or how they interact links a visual review page from its pull request, as the
[change template](../../.github/PULL_REQUEST_TEMPLATE/change.md) asks: screenshots and recordings of the changed flow.
It lets a person judge whether the change is the product they meant without reading code. It is not evidence that the
change is correct, which is why it never gates a merge and never stands in for a claim or the verifier's report.

## Why Copilot is advice

Copilot reviews every push to a pull request that is ready for review. Its comments are input to the person's review,
not a gate, because a person's approval is what says the change is the one they wanted. Each review also costs
credits that free runner minutes do not cover, so intermediate pushes avoid triggering one. The skill's
[Review](../../.agents/skills/orchestrate/SKILL.md#review) says how the lead answers Copilot.
