import { assert, it } from "@effect/vitest"
import { Cause, Config, ConfigProvider, Duration, Effect, Exit, Option, Redacted, Result, Schema } from "effect"
import { inspect } from "node:util"
import { describe, vi } from "vitest"

import { type OtelSettings, StartupConfig } from "../../src/config.ts"
import { loadProcessStartup } from "../../src/runtime.ts"
import { badHeadersArb, badSecretHeadersArb, headersArb, secret } from "../helpers/collector-headers.ts"

const BaseConfigProvider = ConfigProvider.fromUnknown({
  BASE_HOSTNAME: "example.test",
  NODE_ENV: "development",
  OTEL_SDK_DISABLED: true,
  TENANT_CONFIG_DIR: "/absolute/path/to/packages/frontend/fixtures/tenant-config",
  TENANT_RESOLUTION: "host",
  TENANT_STATIC_ALIAS: "springfield"
})

const withConfigOverrides = (overrides: Record<string, unknown>, excludeKeys: string[] = []) => {
  return ConfigProvider.fromUnknown(overrides).pipe(
    ConfigProvider.orElse(BaseConfigProvider),
    _withoutKeys(...excludeKeys)
  )
}

const _withoutKeys = (...keys: string[]) => (provider: ConfigProvider.ConfigProvider) => {
  const missing: ConfigProvider.Node | undefined = undefined
  return ConfigProvider.make(
    (path) => {
      if (keys.includes(path.join("."))) {
        return Effect.succeed(missing)
      }
      return provider.load(path)
    }
  )
}

const withoutKeys = (...keys: string[]) => _withoutKeys(...keys)(BaseConfigProvider)

const configError = (exit: Exit.Exit<unknown, unknown>): boolean => {
  if (!Exit.isFailure(exit)) return false
  const error = Cause.findErrorOption(exit.cause)
  return Option.isSome(error) && error.value instanceof Config.ConfigError
}

describe("StartupConfig settings", () => {
  describe(".env", () => {
    it.effect("defaults to development", () => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.env, "development")
      }).pipe(
        Effect.provideService(ConfigProvider.ConfigProvider, withoutKeys("NODE_ENV"))
      )
    })

    it.effect.each([
      ["development"],
      ["production"],
      ["test"]
    ])("sets the .env from NODE_ENV=%s", ([env]) => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.env, env)
      }).pipe(
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          withConfigOverrides({
            NODE_ENV: env
          })
        )
      )
    })

    it.effect("fails on an unsupported NODE_ENV instead of defaulting", () => {
      return Effect.gen(function*() {
        const exit = yield* Effect.exit(StartupConfig)
        assert.isTrue(configError(exit))
      }).pipe(
        Effect.provideService(ConfigProvider.ConfigProvider, withConfigOverrides({ NODE_ENV: "staging" }))
      )
    })
  })

  describe(".tenant", () => {
    describe(".configDir [PREETS-TENANT-004]", () => {
      it.effect.each([
        ["static"],
        ["host"]
      ])("fails if not set when resolution is %s", ([resolution]) => {
        return Effect.gen(function*() {
          const exit = yield* Effect.exit(StartupConfig)
          assert.isTrue(Exit.isFailure(exit))
        }).pipe(
          Effect.provideService(
            ConfigProvider.ConfigProvider,
            withConfigOverrides({
              TENANT_RESOLUTION: resolution
            }, ["TENANT_CONFIG_DIR"])
          )
        )
      })
      it.effect("succeeds if set", () => {
        const configDir = "/absolute/path/to/packages/frontend/fixtures/tenant-config"
        return Effect.gen(function*() {
          const config = yield* StartupConfig
          assert.deepEqual(config.tenant.configDir, configDir)
        }).pipe(
          Effect.provideService(
            ConfigProvider.ConfigProvider,
            withConfigOverrides({
              TENANT_CONFIG_DIR: configDir
            })
          )
        )
      })
    })
    describe(".resolution", () => {
      describe("when .env is production", () => {
        it.effect("keeps static resolution and its alias", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.deepEqual(config.tenant, {
              configDir: "/absolute/path/to/packages/frontend/fixtures/tenant-config",
              resolution: "static",
              staticAlias: "shelbyville"
            })
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                NODE_ENV: "production",
                TENANT_RESOLUTION: "static",
                TENANT_STATIC_ALIAS: "shelbyville"
              })
            )
          )
        })
        it.effect("succeeds if resolution is host", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.deepEqual(config.tenant.resolution, "host")
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                NODE_ENV: "production",
                TENANT_RESOLUTION: "host"
              })
            )
          )
        })
      })

      describe("when env is not production", () => {
        it.effect.each([
          ["development", "host"],
          ["development", "static"],
          ["test", "host"],
          ["test", "static"]
        ])("succeeds if resolution is %s", ([env, resolution]) => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.deepEqual(config.tenant.resolution, resolution)
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                NODE_ENV: env,
                TENANT_RESOLUTION: resolution
              })
            )
          )
        })
      })
    })
    describe(".baseHostname [PREETS-TENANT-003]", () => {
      describe("when .resolution is host", () => {
        it.effect("fails if baseHostname is not set", () => {
          return Effect.gen(function*() {
            const exit = yield* Effect.exit(StartupConfig)
            assert.isTrue(Exit.isFailure(exit))
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "host"
              }, ["BASE_HOSTNAME"])
            )
          )
        })
        it.effect("succeeds if baseHostname is set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.deepPropertyVal(config.tenant, "baseHostname", "example.test")
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                BASE_HOSTNAME: "example.test",
                TENANT_RESOLUTION: "host"
              })
            )
          )
        })
      })
      describe("when .resolution is static", () => {
        it.effect("succeeds if baseHostname is not set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.doesNotHaveAnyKeys(config.tenant, ["baseHostname"])
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "static",
                TENANT_STATIC_ALIAS: "springfield"
              }, ["BASE_HOSTNAME"])
            )
          )
        })
      })
      describe("when .env is production and .resolution is static", () => {
        it.effect("succeeds if baseHostname is not set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.doesNotHaveAnyKeys(config.tenant, ["baseHostname"])
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                NODE_ENV: "production",
                TENANT_RESOLUTION: "static",
                TENANT_STATIC_ALIAS: "shelbyville"
              }, ["BASE_HOSTNAME"])
            )
          )
        })
      })
    })
    describe(".staticAlias", () => {
      describe("when .resolution is static", () => {
        it.effect("fails if staticAlias is not set", () => {
          return Effect.gen(function*() {
            const exit = yield* Effect.exit(StartupConfig)
            assert.isTrue(Exit.isFailure(exit))
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "static"
              }, ["TENANT_STATIC_ALIAS"])
            )
          )
        })
        it.effect("succeeds if staticAlias is set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.deepPropertyVal(config.tenant, "staticAlias", "springfield")
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "static",
                TENANT_STATIC_ALIAS: "springfield"
              })
            )
          )
        })
      })
      describe("when .resolution is host", () => {
        it.effect("succeeds if staticAlias is not set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.doesNotHaveAnyKeys(config.tenant, ["staticAlias"])
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "host"
              }, ["TENANT_STATIC_ALIAS"])
            )
          )
        })
        it.effect("ignores staticAlias if set", () => {
          return Effect.gen(function*() {
            const config = yield* StartupConfig
            assert.doesNotHaveAnyKeys(config.tenant, ["staticAlias"])
          }).pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              withConfigOverrides({
                TENANT_RESOLUTION: "host",
                TENANT_STATIC_ALIAS: "springfield"
              })
            )
          )
        })
      })
    })
  })

  describe(".tenant resolution mode", () => {
    it.effect.each(
      [
        ["a missing", withoutKeys("TENANT_RESOLUTION")],
        ["an unknown", withConfigOverrides({ TENANT_RESOLUTION: "subdomain" })]
      ] as const
    )("refuses %s resolution mode and names the setting", ([, provider]) =>
      Effect.gen(function*() {
        const exit = yield* Effect.exit(StartupConfig).pipe(
          Effect.provideService(ConfigProvider.ConfigProvider, provider)
        )
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "TENANT_RESOLUTION")
      }))
  })

  describe(".redis", () => {
    it.effect("defaults the local compose URL when REDIS_URL is absent", () => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.redisUrl, "redis://127.0.0.1:6379")
      }).pipe(
        Effect.provideService(ConfigProvider.ConfigProvider, BaseConfigProvider)
      )
    })

    it.effect("reads REDIS_URL", () => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.redisUrl, "redis://cache.test:6379")
      }).pipe(
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          withConfigOverrides({ REDIS_URL: "redis://cache.test:6379" })
        )
      )
    })
  })

  describe(".session", () => {
    it.effect("defaults the versioned session prefix when SESSION_KEY_PREFIX is absent", () => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.session.keyPrefix, "preets:session:v1")
      }).pipe(
        Effect.provideService(ConfigProvider.ConfigProvider, BaseConfigProvider)
      )
    })

    it.effect("reads SESSION_KEY_PREFIX", () => {
      return Effect.gen(function*() {
        const config = yield* StartupConfig
        assert.deepEqual(config.session.keyPrefix, "test:session:owned")
      }).pipe(
        Effect.provideService(
          ConfigProvider.ConfigProvider,
          withConfigOverrides({ SESSION_KEY_PREFIX: "test:session:owned" })
        )
      )
    })
  })
})

// StartupConfig contract: one Config failure before infrastructure, without URL or protocol selection.
describe("StartupConfig [PREETS-TENANT-004]", () => {
  it.effect("fails with ConfigError when TENANT_CONFIG_DIR is omitted", () => {
    return Effect.gen(function*() {
      const exit = yield* Effect.exit(StartupConfig)
      assert.isTrue(configError(exit))
    }).pipe(
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        withConfigOverrides({}, ["TENANT_CONFIG_DIR"])
      )
    )
  })

  it.effect("defaults LOG_LEVEL to Info", () => {
    return Effect.gen(function*() {
      const config = yield* StartupConfig
      assert.strictEqual(config.logLevel, "Info")
      assert.strictEqual(config.tenant.resolution, "host")
    }).pipe(
      Effect.provideService(ConfigProvider.ConfigProvider, BaseConfigProvider)
    )
  })

  it.effect("fails with ConfigError when LOG_LEVEL is invalid", () => {
    return Effect.gen(function*() {
      const exit = yield* Effect.exit(StartupConfig)
      assert.isTrue(configError(exit))
    }).pipe(
      Effect.provideService(
        ConfigProvider.ConfigProvider,
        withConfigOverrides({ LOG_LEVEL: "loud" })
      )
    )
  })
})

const startupWith = (overrides: Record<string, unknown>) =>
  Effect.exit(StartupConfig).pipe(
    Effect.provideService(ConfigProvider.ConfigProvider, withConfigOverrides(overrides))
  )

const failureText = (exit: Exit.Exit<unknown, unknown>): string =>
  Exit.isFailure(exit) ? String(Cause.squash(exit.cause)) : ""

describe("StartupConfig authentication [PREETS-SESSION-002]", () => {
  it.effect("defaults absent authentication settings", () =>
    Effect.gen(function*() {
      const exit = yield* startupWith({})
      assert.isTrue(Exit.isSuccess(exit))
      if (Exit.isSuccess(exit)) {
        const { authentication } = exit.value
        assert.isFalse(authentication.allowInsecureLoopback)
        assert.deepEqual(authentication.callbackOrigins, {})
        assert.deepEqual(authentication.clientSecrets, {})
        assert.strictEqual(authentication.transactions.prefix, "preets:oidc-tx:v1")
        assert.strictEqual(Duration.toSeconds(authentication.transactions.ttl), 600)
      }
    }))

  it.effect.each(["0", "-1", "1.5", "word", "601", "060", " 60", "1e2", "0x10", "999999999999999999999999"])(
    "rejects transaction TTL %s without echoing it",
    (ttl) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ OIDC_TX_TTL_SECONDS: ttl })
        assert.isTrue(configError(exit))
        assert.notInclude(failureText(exit), ttl)
      })
  )

  it.effect.each(["1", "600"])("accepts transaction TTL boundary %s", (ttl) =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ OIDC_TX_TTL_SECONDS: ttl })
      assert.isTrue(Exit.isSuccess(exit))
      if (Exit.isSuccess(exit)) {
        assert.strictEqual(Duration.toSeconds(exit.value.authentication.transactions.ttl), Number(ttl))
      }
    }))

  it.effect("keeps a decoded client secret redacted", () =>
    Effect.gen(function*() {
      const secret = "controlled-client-secret"
      const exit = yield* startupWith({ OIDC_CLIENT_SECRETS_JSON: JSON.stringify({ alpha: secret }) })
      assert.isTrue(Exit.isSuccess(exit))
      if (Exit.isSuccess(exit)) {
        const { clientSecrets } = exit.value.authentication
        assert.notInclude(`${inspect(clientSecrets)} ${JSON.stringify(clientSecrets)}`, secret)
        assert.strictEqual(clientSecrets.alpha && Redacted.value(clientSecrets.alpha), secret)
      }
    }))

  it.effect("rejects malformed credential JSON without echoing it", () =>
    Effect.gen(function*() {
      const raw = "{controlled-invalid-secret-map"
      const exit = yield* startupWith({ OIDC_CLIENT_SECRETS_JSON: raw })
      assert.isTrue(configError(exit))
      assert.notInclude(failureText(exit), raw)
    }))

  it.effect.each(
    [
      ["\"controlled-shape-secret\"", "controlled-shape-secret"],
      ["[\"controlled-shape-secret\"]", "controlled-shape-secret"],
      ["{\"alpha\":7319246}", "7319246"],
      ["{\"alpha\":[\"controlled-shape-secret\"]}", "controlled-shape-secret"],
      ["{\"alpha\":\"\"}", "alpha"]
    ] as const
  )("rejects wrong-shape credential JSON %s without echoing it", ([raw, marker]) =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ OIDC_CLIENT_SECRETS_JSON: raw })
      assert.isTrue(configError(exit))
      const text = failureText(exit)
      assert.include(text, "OIDC_CLIENT_SECRETS_JSON")
      assert.notInclude(text, marker)
    }))

  it.effect("rejects malformed callback configuration", () =>
    Effect.gen(function*() {
      assert.isTrue(configError(yield* startupWith({ OIDC_CALLBACK_ORIGINS_JSON: "not-json" })))
    }))

  it.effect("rejects a callback authority that is not an origin", () =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ OIDC_CALLBACK_ORIGINS_JSON: JSON.stringify({ alpha: "https://a.test/path" }) })
      assert.isTrue(configError(exit))
    }))
})

const otelOn = {
  OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318/",
  OTEL_SDK_DISABLED: false,
  OTEL_SERVICE_NAME: "pre-ets-frontend"
}

const browserTracingOf = (exit: Exit.Exit<{ readonly otel: OtelSettings }, unknown>) =>
  Exit.isSuccess(exit) && !exit.value.otel.disabled ? exit.value.otel.browserTracing : undefined

const endpointRefusal =
  "BROWSER_TRACING_ENABLED requires an OTEL_EXPORTER_OTLP_ENDPOINT without credentials, query, or fragment"

const trueLiterals = ["true", "yes", "on", "1", "y"] as const
const falseLiterals = ["false", "no", "off", "0", "n"] as const

const otelOf = (exit: Exit.Exit<{ readonly otel: OtelSettings }, unknown>) =>
  Exit.isSuccess(exit) ? exit.value.otel : undefined

/** Starts with the switch left to `overrides`. The base turns it off, and an empty override would fall through to that. */
const startupWithoutSwitch = (overrides: Record<string, unknown>) =>
  Effect.exit(StartupConfig).pipe(
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromUnknown(overrides).pipe(ConfigProvider.orElse(withoutKeys("OTEL_SDK_DISABLED")))
    )
  )

describe("StartupConfig telemetry switch", () => {
  it.effect.each(
    [
      ["unset", {}],
      ["empty", { OTEL_SDK_DISABLED: "" }],
      ["false", { OTEL_SDK_DISABLED: "false" }]
    ] as const
  )("leaves telemetry on when the switch is %s", ([, overrides]) =>
    Effect.gen(function*() {
      const exit = yield* startupWithoutSwitch({
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318/",
        OTEL_SERVICE_NAME: "pre-ets-frontend",
        ...overrides
      })
      assert.strictEqual(otelOf(exit)?.disabled, false)
    }))

  it.effect.each(["1", "yes", "on", "y", "0", "no", "off", "n", "TRUE", "maybe", " true"])(
    "refuses the switch \"%s\"",
    (value) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...otelOn, OTEL_SDK_DISABLED: value })
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "OTEL_SDK_DISABLED")
      })
  )
})

describe("StartupConfig collector endpoint", () => {
  const missingEndpoints = [
    ["unset", {}],
    ["empty", { OTEL_EXPORTER_OTLP_ENDPOINT: "" }]
  ] as const

  it.effect.each(missingEndpoints)(
    "refuses an %s endpoint with telemetry on",
    ([, overrides]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({
          OTEL_SDK_DISABLED: "false",
          OTEL_SERVICE_NAME: "pre-ets-frontend",
          ...overrides
        })
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "OTEL_EXPORTER_OTLP_ENDPOINT")
      })
  )

  it.effect.each(missingEndpoints)(
    "refuses an %s endpoint with the switch unset",
    ([, overrides]) =>
      Effect.gen(function*() {
        const exit = yield* startupWithoutSwitch({ OTEL_SERVICE_NAME: "pre-ets-frontend", ...overrides })
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "OTEL_EXPORTER_OTLP_ENDPOINT")
      })
  )

  it.effect.each(missingEndpoints)(
    "starts with an %s endpoint with telemetry off",
    ([, overrides]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({
          OTEL_SDK_DISABLED: "true",
          OTEL_SERVICE_NAME: "pre-ets-frontend",
          ...overrides
        })
        assert.isTrue(Exit.isSuccess(exit))
      })
  )
})

describe("StartupConfig collector headers", () => {
  it.effect.each(
    [
      ["unset", {}],
      ["empty", { OTEL_EXPORTER_OTLP_HEADERS: "" }]
    ] as const
  )("gives no headers when they are %s", ([, overrides]) =>
    Effect.gen(function*() {
      const otel = otelOf(yield* startupWith({ ...otelOn, ...overrides }))
      assert.deepStrictEqual(otel?.disabled === false ? otel.headers : undefined, {})
    }))

  it.effect.prop("accepts arbitrary header pairs", [headersArb], ([headers]) =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ ...otelOn, OTEL_EXPORTER_OTLP_HEADERS: headers })
      assert.strictEqual(otelOf(exit)?.disabled, false)
    }))

  it.effect("gives each header its decoded name and value", () =>
    Effect.gen(function*() {
      const otel = otelOf(
        yield* startupWith({
          ...otelOn,
          OTEL_EXPORTER_OTLP_HEADERS: "x%2Dapi-key=a%20b,Authorization=Basic a+b/c==,x-note=a;b"
        })
      )
      assert.deepStrictEqual(
        otel?.disabled === false ? otel.headers : undefined,
        { Authorization: "Basic a+b/c==", "x-api-key": "a b", "x-note": "a;b" }
      )
    }))

  it.effect.prop(
    "turns telemetry off on true, ignoring bad headers, with a valid endpoint or none",
    [badHeadersArb, Schema.Boolean],
    ([headers, withEndpoint]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({
          OTEL_EXPORTER_OTLP_ENDPOINT: withEndpoint ? otelOn.OTEL_EXPORTER_OTLP_ENDPOINT : undefined,
          OTEL_EXPORTER_OTLP_HEADERS: headers,
          OTEL_SDK_DISABLED: "true"
        })
        assert.deepStrictEqual(otelOf(exit), { disabled: true })
      })
  )

  it.effect.prop(
    "refuses arbitrary bad headers",
    [badHeadersArb],
    ([headers]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...otelOn, OTEL_EXPORTER_OTLP_HEADERS: headers })
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "OTEL_EXPORTER_OTLP_HEADERS")
      }),
    // Enough for the slips the generators single out, such as a check that lets only a line break through.
    { arbitrary: { runs: 5000 }, timeout: 20_000 }
  )

  it.effect.prop(
    "refuses arbitrary bad headers without showing a secret",
    [badSecretHeadersArb],
    ([headers]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...otelOn, OTEL_EXPORTER_OTLP_HEADERS: headers })
        assert.isTrue(configError(exit))
        assert.notInclude(failureText(exit), secret)
      }),
    { arbitrary: { runs: 5000 }, timeout: 20_000 }
  )
})

describe("StartupConfig browser tracing switch", () => {
  it.effect.each(
    [
      ["OTEL on, switch unset", otelOn, false],
      ["OTEL on, switch true", { ...otelOn, BROWSER_TRACING_ENABLED: "true" }, true],
      ["OTEL on, switch false", { ...otelOn, BROWSER_TRACING_ENABLED: "false" }, false],
      ["OTEL off, switch unset", {}, false],
      ["OTEL off, switch true", { BROWSER_TRACING_ENABLED: "true" }, false],
      ["OTEL off, switch false", { BROWSER_TRACING_ENABLED: "false" }, false]
    ] as const
  )("%s starts with browser tracing on: %s", ([, overrides, on]) =>
    Effect.gen(function*() {
      const exit = yield* startupWith(overrides)
      assert.isTrue(Exit.isSuccess(exit))
      assert.strictEqual(browserTracingOf(exit) !== undefined, on)
    }))

  it.effect.each([["OTEL on", otelOn], ["OTEL off", {}]] as const)(
    "%s refuses startup on an unrecognized switch value",
    ([, overrides]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...overrides, BROWSER_TRACING_ENABLED: "maybe" })
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "BROWSER_TRACING_ENABLED")
      })
  )

  it.effect.prop(
    "browser tracing is on if and only if OTEL is on and the switch decodes to true",
    [Schema.Boolean, Schema.Literals(["unset", ...trueLiterals, ...falseLiterals])],
    ([otelEnabled, switchValue]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({
          ...(otelEnabled ? otelOn : {}),
          ...(switchValue === "unset" ? {} : { BROWSER_TRACING_ENABLED: switchValue })
        })
        assert.isTrue(Exit.isSuccess(exit))
        const expected = otelEnabled && (trueLiterals as readonly string[]).includes(switchValue)
        assert.strictEqual(browserTracingOf(exit) !== undefined, expected)
      })
  )
})

describe("StartupConfig browser tracing settings", () => {
  const on = { ...otelOn, BROWSER_TRACING_ENABLED: "true" }

  it.effect("carries exactly the server's endpoint, export timing, name, version, and run identifier, and no headers", () =>
    Effect.gen(function*() {
      const exit = yield* startupWith({
        ...on,
        OTEL_EXPORTER_OTLP_HEADERS: "Authorization=Bearer synthetic-collector-token",
        OTEL_RESOURCE_ATTRIBUTES: "service.version=abc123,service.instance.id=run%2D1",
        OTEL_SERVICE_VERSION: "abc123",
        TELEMETRY_EXPORT_TIMING: "batch"
      })
      const settings = browserTracingOf(exit)
      assert.deepStrictEqual(
        settings === undefined ? undefined : { ...settings, endpoint: settings.endpoint.href },
        {
          endpoint: "http://127.0.0.1:4318/",
          exportTiming: "batch",
          serviceInstanceId: "run-1",
          serviceName: "pre-ets-frontend",
          serviceVersion: "abc123"
        }
      )
    }))

  it.effect.each(
    [
      ["immediate", "production"],
      ["batch", "development"]
    ] as const
  )(
    "carries the server's %s export timing, set over the %s default",
    ([timing, mode]) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...on, NODE_ENV: mode, TELEMETRY_EXPORT_TIMING: timing })
        assert.strictEqual(exportTimingOf(exit), timing)
        assert.strictEqual(browserTracingOf(exit)?.exportTiming, timing)
      })
  )

  it.effect.each(["service.instance.id=run-1,broken", "service.instance.id=run-1,a=b=c", "service.instance.id=%E0"])(
    "starts without a run identifier when the resource attribute list %s is malformed",
    (attributes) =>
      Effect.gen(function*() {
        const exit = yield* startupWith({ ...on, OTEL_RESOURCE_ATTRIBUTES: attributes })
        assert.isTrue(Exit.isSuccess(exit))
        assert.isDefined(browserTracingOf(exit))
        assert.isUndefined(browserTracingOf(exit)?.serviceInstanceId)
      })
  )

  it.effect.each(["true", "false"])(
    "refuses a malformed credential-bearing endpoint without echoing it (switch %s)",
    (switchValue) =>
      Effect.gen(function*() {
        const raw = "http://user:secret@[bad"
        const exit = yield* startupWith({
          ...otelOn,
          BROWSER_TRACING_ENABLED: switchValue,
          OTEL_EXPORTER_OTLP_ENDPOINT: raw
        })
        assert.isTrue(configError(exit))
        const text = failureText(exit)
        assert.include(text, "OTEL_EXPORTER_OTLP_ENDPOINT")
        assert.notInclude(text, "secret")
        assert.notInclude(text, "[bad")
      })
  )

  it.effect.each(
    [
      ["http://user:secret@127.0.0.1:4318/", "secret"],
      ["http://127.0.0.1:4318/?api_key=synthetic-key", "synthetic-key"],
      ["http://127.0.0.1:4318/#x", "#x"],
      ["ftp://127.0.0.1:4318/", "ftp:"]
    ] as const
  )("refuses endpoint %s when the switch is on, without echoing it", ([endpoint, secret]) =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ ...on, OTEL_EXPORTER_OTLP_ENDPOINT: endpoint })
      assert.isTrue(configError(exit))
      const text = failureText(exit)
      assert.include(text, endpointRefusal)
      assert.notInclude(text, secret)
      assert.notInclude(text, "127.0.0.1")
    }))

  it.effect.each([
    "http://user:secret@127.0.0.1:4318/",
    "http://127.0.0.1:4318/?api_key=synthetic-key",
    "http://127.0.0.1:4318/#x"
  ])("accepts endpoint %s for server-only export when the switch is off", (endpoint) =>
    Effect.gen(function*() {
      const exit = yield* startupWith({ ...otelOn, OTEL_EXPORTER_OTLP_ENDPOINT: endpoint })
      assert.isTrue(Exit.isSuccess(exit))
      assert.isUndefined(browserTracingOf(exit))
    }))
})

const modes = ["production", "development", "test", "absent"] as const
const timingSettings = ["absent", "empty", "immediate", "batch"] as const

/** The raw `TELEMETRY_EXPORT_TIMING` for a label; `undefined` leaves the setting out. */
const rawTiming = (setting: typeof timingSettings[number]) =>
  setting === "absent" ? undefined : setting === "empty" ? "" : setting

/** In `mode` (`absent` removes `NODE_ENV`); an undefined `timing` leaves `TELEMETRY_EXPORT_TIMING` absent. */
const startupWithTiming = (
  mode: typeof modes[number],
  timing: string | undefined,
  overrides: Record<string, unknown> = otelOn
) =>
  Effect.exit(StartupConfig).pipe(
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      withConfigOverrides(
        { ...overrides, NODE_ENV: mode, TELEMETRY_EXPORT_TIMING: timing },
        mode === "absent" ? ["NODE_ENV"] : []
      )
    )
  )

const exportTimingOf = (exit: Exit.Exit<{ readonly otel: OtelSettings }, unknown>) =>
  Exit.isSuccess(exit) && !exit.value.otel.disabled ? exit.value.otel.exportTiming : undefined

/** Values that are neither setting value nor empty, starting with near misses in case and spacing. */
const UnrecognizedTiming = Schema.Union([
  Schema.Literals(["Immediate", "IMMEDIATE", "Batch", "BATCH", " batch", "immediate ", "now"]),
  Schema.String.pipe(Schema.check(Schema.makeFilter((value) => !["", "batch", "immediate"].includes(value))))
])

describe("StartupConfig export timing", () => {
  it.effect.each(
    [
      ["production", "absent", "batch"],
      ["production", "empty", "batch"],
      ["production", "immediate", "immediate"],
      ["production", "batch", "batch"],
      ["development", "absent", "immediate"],
      ["development", "empty", "immediate"],
      ["development", "immediate", "immediate"],
      ["development", "batch", "batch"],
      ["test", "absent", "immediate"],
      ["test", "empty", "immediate"],
      ["test", "immediate", "immediate"],
      ["test", "batch", "batch"],
      ["absent", "absent", "immediate"],
      ["absent", "empty", "immediate"],
      ["absent", "immediate", "immediate"],
      ["absent", "batch", "batch"]
    ] as const
  )("NODE_ENV %s with TELEMETRY_EXPORT_TIMING %s exports %s", ([mode, setting, expected]) =>
    Effect.gen(function*() {
      const exit = yield* startupWithTiming(mode, rawTiming(setting))
      assert.isTrue(Exit.isSuccess(exit))
      assert.strictEqual(exportTimingOf(exit), expected)
    }))

  it.effect.prop(
    "exports immediately exactly when the setting is immediate, or it is unset and the process is not production, and the page follows",
    [Schema.Literals(modes), Schema.Literals(timingSettings), Schema.Boolean],
    ([mode, setting, browserTracing]) =>
      Effect.gen(function*() {
        const overrides = browserTracing ? { ...otelOn, BROWSER_TRACING_ENABLED: "true" } : otelOn
        const exit = yield* startupWithTiming(mode, rawTiming(setting), overrides)
        assert.isTrue(Exit.isSuccess(exit))
        const unset = setting === "absent" || setting === "empty"
        const expected = setting === "immediate" || (unset && mode !== "production") ? "immediate" : "batch"
        assert.strictEqual(exportTimingOf(exit), expected)
        assert.strictEqual(browserTracingOf(exit)?.exportTiming, browserTracing ? expected : undefined)
      })
  )

  it.effect.prop(
    "refuses startup on an unrecognized value and names the setting, with OTEL on and off",
    [UnrecognizedTiming, Schema.Boolean, Schema.Literals(modes)],
    ([value, otelEnabled, mode]) =>
      Effect.gen(function*() {
        const exit = yield* startupWithTiming(mode, value, otelEnabled ? otelOn : {})
        assert.isTrue(configError(exit))
        assert.include(failureText(exit), "TELEMETRY_EXPORT_TIMING")
      })
  )
})

/** The settings a start cannot do without, telemetry being on. */
const requiredEnv = {
  OTEL_EXPORTER_OTLP_ENDPOINT: "http://127.0.0.1:4318/",
  OTEL_SERVICE_NAME: "pre-ets-frontend",
  TENANT_CONFIG_DIR: "/absolute/path/to/packages/frontend/fixtures/tenant-config",
  TENANT_RESOLUTION: "static",
  TENANT_STATIC_ALIAS: "springfield"
}

const optionalSettings = [
  "BASE_HOSTNAME",
  "BROWSER_TRACING_ENABLED",
  "LOG_LEVEL",
  "NODE_ENV",
  "OIDC_ALLOW_INSECURE_LOOPBACK",
  "OIDC_CALLBACK_ORIGINS_JSON",
  "OIDC_CLIENT_SECRETS_JSON",
  "OIDC_TX_KEY_PREFIX",
  "OIDC_TX_TTL_SECONDS",
  "OTEL_EXPORTER_OTLP_HEADERS",
  "OTEL_RESOURCE_ATTRIBUTES",
  "OTEL_SDK_DISABLED",
  "OTEL_SERVICE_VERSION",
  "REDIS_URL",
  "SESSION_KEY_PREFIX",
  "TELEMETRY_EXPORT_TIMING"
]

describe("The read of the process environment a start makes", () => {
  // `loadProcessStartup` keeps the environment of its first read, so this file reads it once.
  it.effect("counts an empty optional setting as unset", () =>
    Effect.gen(function*() {
      yield* Effect.addFinalizer(() => Effect.sync(() => vi.unstubAllEnvs()))
      for (const [name, value] of Object.entries(requiredEnv)) vi.stubEnv(name, value)
      for (const name of optionalSettings) vi.stubEnv(name, "")
      const unset = yield* StartupConfig.parse(ConfigProvider.fromUnknown(requiredEnv))
      assert.deepStrictEqual(yield* Effect.result(loadProcessStartup), Result.succeed(unset))
    }))
})
