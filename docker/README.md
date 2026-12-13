# Local services

The root [`compose.yaml`](../compose.yaml) defines the local services: Redis (the frontend session store and OIDC
transaction store), Keycloak (the local identity provider), Postgres, the profiled Flyway migration runner and the
optional `otel-lgtm` collector. The application processes run on the host. Start and stop commands are in the
[README](../README.md#local-external-services). This file holds what you need to know when a service does not behave as
expected. Where this file and `compose.yaml`, the frontend
[`.env.example`](../packages/frontend/.env.example) or the [migrations](../packages/backend/migrations/) differ, those
files win.

## Keycloak

Keycloak imports the tracked realm [`keycloak/pre-ets-realm.json`](keycloak/pre-ets-realm.json) only when the `pre-ets`
realm is absent, so editing the file changes nothing in a running or stopped container. To import a changed realm, such
as new users, clients or origins, recreate the container, then restart the frontend:

```sh
docker compose up -d --wait --force-recreate keycloak
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/realms/pre-ets/.well-known/openid-configuration
# Expect: 200
```

Restart the frontend (`pnpm dev:frontend`) after the recreate: it caches each provider's discovery metadata for up to
five minutes, and a restart discards it at once.

A fixture client that hardcodes a claim the realm's `basic` client scope also maps, such as `auth_time`, leaves `basic`
out of its default client scopes. With both mappers, Keycloak's mapper order decides which value the token carries, and
that order changes with each realm import. Without `basic`, ID tokens still carry `sub`; only access tokens, which the
application does not read, lose it.

## Redis

Redis is shared by every process and test run that uses it. Never run `FLUSHALL` or `FLUSHDB` against it. Delete only
the keys under a prefix you own: the `SESSION_KEY_PREFIX` and `OIDC_TX_KEY_PREFIX` of your process or test run (BDD runs
use `preets:bdd:` prefixes), or use an isolated Redis database.

```sh
prefix='preets:bdd:'
docker compose exec redis redis-cli --scan --pattern "${prefix}*" | wc -l
docker compose exec redis sh -c "redis-cli --scan --pattern '${prefix}*' | xargs -r redis-cli unlink"
docker compose exec redis redis-cli --scan --pattern "${prefix}*" | wc -l
# Expect: 0 after the delete; keys under other prefixes remain
```

## Flyway on Apple Silicon

The published Flyway image is AMD64-only, so on Apple Silicon Docker Desktop runs it under emulation.
