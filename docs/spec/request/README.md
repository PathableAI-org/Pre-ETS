# Request

The request phase: what a deployment does for each request it serves.

- **Kind of run:** one request, from the raw request to the evidence its handler accepts.
- **Environment:** what every request assumes of a started deployment, in [`environment.md`](environment.md): a
  signature and a `wellFormed` predicate, with a witness that some environment is well-formed.
- **Subject:** the raw request, invalid states included; it is the [request pipeline](pipeline.md)'s root evidence.
- **Result:** the evidence a handler accepts, such as an admitted session or an established session, and the response a
  request gets, which the features' decision tables decide.

Every claim of the request phase that depends on the environment takes `wellFormed[e]` in its antecedent. How a start
builds an environment is the [boundary](../system/start.md)'s claim: no file here opens a file under `startup/`.

Files: [environment.md](environment.md), [pipeline.md](pipeline.md), [tenancy.md](tenancy.md),
[request.md](request.md), [response.md](response.md), [session.md](session.md).

## Claim map

The features' claim maps hold each claim's sentence; this table says which claim a request file holds, so that a request
file is not read as holding a claim only because it declares a model.

| ID               | Held by                                                                 | Sentence in                                                   |
| ---------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------- |
| SPEC-TENANT-007  | [pipeline.md](pipeline.md)                                              | [tenant resolution](../tenant_resolution/README.md#claim-map) |
| SPEC-TENANT-010  | [pipeline.md](pipeline.md)                                              | [tenant resolution](../tenant_resolution/README.md#claim-map) |
| SPEC-SESSION-001 | [pipeline.md](pipeline.md)                                              | [session admission](../session_admission/README.md#claim-map) |
| SPEC-SESSION-002 | [pipeline.md](pipeline.md)                                              | [session admission](../session_admission/README.md#claim-map) |
| SPEC-SESSION-021 | [pipeline.md](pipeline.md)                                              | [sign-in](../sign_in/README.md#claim-map)                     |
| SPEC-SESSION-040 | [pipeline.md](pipeline.md)                                              | [sign-in](../sign_in/README.md#claim-map)                     |
| SPEC-CONFIG-011  | [tenancy.md](tenancy.md), which checks it for a well-formed environment | [process start claims](../README.md#process-start-claims)     |
