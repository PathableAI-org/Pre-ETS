---
title: Pipeline vocabulary
---

# Pipeline vocabulary: evidence, stages and the flow between them

This is the one model both phases need, so it is the one file kept under `model/`: the [startup
pipeline](../startup/pipeline.md), the [request pipeline](../request/pipeline.md) and the
[phase boundary](../system/start.md) all state their ordering as evidence, and one vocabulary lets the phase boundary check a flow
that crosses from one phase to the other. A stage needs one piece of evidence and gives one. Each pipeline extends
`Evidence` and `Stage` with its own, and neither opens the other, so no phase depends on another through this file.

```alloy
module model/pipeline

abstract sig Evidence {}
abstract sig Stage { needs: one Evidence, gives: one Evidence }

fun flow: Evidence -> Evidence { ~needs.gives }
```

## Limits

- **Not a claim file:** it holds no claim and no check. Each pipeline checks its own table.
