---
title: The collector as an external service
---

# The collector: when it has answered a health check

What the collector defines to be checked, as the
[health check pipeline](pipeline.md#what-an-external-service-defines) asks of every external service. Its settings are in
[telemetry's contribution to the system configuration](../startup/telemetry.md). A health check treats the collector like
any other service. That a start checks it first is the [startup pipeline](../startup/pipeline.md)'s rule.

```alloy
module health_check/collector
open health_check/pipeline

one sig CollectorService extends ExternalService {}

-- SPEC-START-019
run theCollectorCanFailAHealthCheck {
  some reply: ExternalService -> one Reply | not healthCheckPasses[CollectorService, reply]
} for 1
```

- **Harmless request.** It is a real span that records something the container did, sent to the collector endpoint with
  the collector headers valid system configuration gives. A real span, rather than a made-up one, leaves nothing in the
  telemetry an operator has to tell apart from what the container did. Whoever runs the health check says which span it
  is.
- **What it accepts.** The collector accepts that span. An accepted span shows that the collector takes this container's
  telemetry. It never shows that anything behind the collector stored the span.
- **Error conditions.** The collector has not answered when any of the following is true:
  - no connection to it can be made, or it cannot be verified as the collector its endpoint names;
  - it refuses the collector headers, or asks for some and none are set;
  - it rejects the span, or replies with something that cannot be read;
  - it gives no answer in time.

## Limits

- **Rules, not models.** The harmless request, what the collector accepts and its error conditions are reviewed and not
  tool-checked, for tests of the code to derive from.
