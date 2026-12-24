/** Redis as a service of its own, with its health check. The session store is one user of Redis, not this service. */
import type * as Redis from "effect/persistence/Redis"

import { Context, Effect, Layer, type Redacted } from "effect"

import type { HealthChecked } from "./health-check.js"

export const redisServiceName = "redis"

export interface RedisSettings {
  readonly password: Redacted.Redacted | undefined
  readonly url: URL
}

export class RedisService extends Context.Service<
  RedisService,
  HealthChecked<typeof redisServiceName> & { readonly redis: Redis.Redis["Service"] }
>()("RedisService") {
  /**
   * Building this layer must not contact Redis. It is to be built on `Redis.make` with a node-redis client that is
   * created but not connected, and connects on its first command, so that the health check's read-only command (`PING`)
   * is the first contact. `NodeRedis.layer` does not fit: it connects while it is built. The check's `retries` is
   * `"runner"`.
   */
  static readonly layer = (_settings: RedisSettings): Layer.Layer<RedisService> =>
    Layer.effect(RedisService, Effect.die(new Error("not implemented: redis layer")))
}
