# Session admission rules

Which resources are designated public. The [pipeline](../pipeline.md) checks that every handler outside the
designated list needs an admitted session (SPEC-SESSION-001); this file names what each public handler stands for, so
code and its tests can derive the list. Each claim's sentence is in the [claim map](README.md#claim-map).

## Properties

- SPEC-SESSION-001: a resource is public only when it is on the list below. Adding a resource does not add it to the
  list, so it is protected until a change designates it.
- SPEC-SESSION-010: a public resource, recovery content and the forbidden page included, holds no protected
  information.
- SPEC-TENANT-007: every public resource except assets and health checks takes a resolved tenant, so a request for one
  whose host names no tenant still ends as tenant not found.

## Named examples

| Resource                                            | Pipeline handler                              | Why it is public                                               |
| --------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------- |
| Sign-in start                                       | Sign-in                                       | Sign-in must begin before a session exists                     |
| Sign-in callback                                    | Sign-in                                       | Sign-in completes before a session exists                      |
| Sign-in error page and the sign-in unavailable page | Sign-in                                       | A failed sign-in is explained without a session                |
| Recovery content for an unauthenticated action      | Recovery page                                 | It explains a missing or expired session                       |
| Every test route                                    | Test routes                                   | Verification runs before sign-in                               |
| Content-hashed build output                         | Assets                                        | It is never tenant-specific and holds no protected information |
| Health checks                                       | Health checks                                 | Operators probe a deployment without a session                 |
| Any other framework request                         | Protected endpoints                           | Not designated: protected until designated individually        |
| Browser and metadata assets, the image optimizer    | Protected endpoints                           | Not designated: protected until a public page needs one        |
| A new page, action or endpoint                      | Protected pages, actions, protected endpoints | Not designated: protected by default                           |
