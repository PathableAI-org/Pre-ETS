# Tenant resolution rules

One pure computation, which tenant alias a request selects, and the rules for taking tenant configuration through the
configuration cache. Each has its properties in plain words and a table of named examples, and property tests derive
from them. When system configuration is valid, cache lifetime included, is in the shared
[system configuration](../startup/system_configuration.md) rules and [tenant resolution's settings](settings.md).
Each claim's sentence is in the [claim map](README.md#claim-map).

## Selecting a tenant alias

A tenant alias is a DNS hostname label, as the glossary defines it. The properties below say which hosts DNS treats as
the same name, and which select no alias.

### Properties

SPEC-TENANT-019, 024 and 025 follow from these properties together:

- Two request hosts that differ only in letter case select the same alias, or both select none.
- The base hostname's letter case never changes which alias a request host selects.
- A request host with one final dot selects the same alias as the same host without it.
- A port is well-formed when it is empty or digits with a value from 0 to 65535, following URL rules; an empty port is
  no port, and leading zeros don't change its value. A request host with a well-formed port selects the same alias as
  the same host without it.
- After removing one final dot and a well-formed port, a host that is one hostname label, a dot and the base hostname
  selects that label, lowercased, and no other host selects an alias.
- The selected alias is always lowercase and always a hostname label.
- A bare base hostname, a host with more than one label in front of the base hostname, a host that ends in another
  hostname, and a host with a path, credentials, a port that is not digits or an out-of-range port select no alias.

SPEC-TENANT-002 covers every host, including one that would select no alias, or another alias, in host mode.

### Named examples

The base hostname is `example.test`, and the static alias is `springfield` in static mode.

| Mode   | Request host                                                                    | Selects        | Why                                        |
| ------ | ------------------------------------------------------------------------------- | -------------- | ------------------------------------------ |
| Host   | `springfield.example.test`                                                      | `springfield`  | One alias label before the base hostname   |
| Host   | `Springfield.Example.Test`                                                      | `springfield`  | Letter case is ignored                     |
| Host   | `springfield.example.test.`                                                     | `springfield`  | One final dot names the same host          |
| Host   | `springfield.example.test:3000`                                                 | `springfield`  | A port never changes the alias             |
| Host   | `north-shore.example.test`                                                      | `north-shore`  | Hyphens are allowed inside an alias        |
| Host   | `springfield2.example.test`                                                     | `springfield2` | Digits are allowed in an alias             |
| Host   | `4h.example.test`                                                               | `4h`           | An alias may start with a digit            |
| Host   | `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.example.test`  | 63 `a`s        | The longest alias                          |
| Host   | `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.example.test` | none           | 64 characters is too long for a label      |
| Host   | `-a.example.test`                                                               | none           | A label can't start with a hyphen          |
| Host   | `a-.example.test`                                                               | none           | A label can't end with a hyphen            |
| Host   | `-.example.test`                                                                | none           | A hyphen alone is not a label              |
| Host   | `.example.test`                                                                 | none           | An empty label                             |
| Host   | `springfield.example.test..`                                                    | none           | Two final dots name no host                |
| Host   | `spring_field.example.test`                                                     | none           | An underscore is not allowed in a hostname |
| Host   | `example.test`                                                                  | none           | Bare base hostname                         |
| Host   | `a.springfield.example.test`                                                    | none           | More than one label before the base        |
| Host   | `springfield.example.com`                                                       | none           | Ends in another hostname                   |
| Host   | `springfield.example.test:`                                                     | `springfield`  | An empty port is no port                   |
| Host   | `springfield.example.test:0`                                                    | `springfield`  | Port 0 is in range                         |
| Host   | `springfield.example.test:03000`                                                | `springfield`  | Leading zeros are allowed                  |
| Host   | `springfield.example.test:65536`                                                | none           | Just past the highest port                 |
| Host   | `springfield.example.test:99999`                                                | none           | An out-of-range port                       |
| Host   | `springfield.example.test:abc`                                                  | none           | A port that is not digits                  |
| Host   | `user@springfield.example.test`                                                 | none           | Credentials in the host                    |
| Host   | `springfield.example.test/home`                                                 | none           | A path in the host                         |
| Static | `riverside.example.test`                                                        | `springfield`  | Static mode ignores the host               |
| Static | `localhost:3000`                                                                | `springfield`  | A host that selects nothing in host mode   |

The letter case of the base hostname is ignored too. With the base hostname written `Example.Test`:

| Mode | Request host               | Selects       | Why                                          |
| ---- | -------------------------- | ------------- | -------------------------------------------- |
| Host | `springfield.example.test` | `springfield` | The base hostname's letter case is ignored   |
| Host | `SPRINGFIELD.EXAMPLE.TEST` | `springfield` | Neither host's letter case changes the alias |

## Taking tenant configuration

A request takes its tenant configuration once, from the configuration cache or, when no cached configuration remains,
from its tenant file, and keeps it for the rest of the request. [cache.md](cache.md) checks that an edit reaches later
requests (SPEC-TENANT-028) for a design that follows these rules; the rules themselves are reviewed and not
tool-checked, for tests of the code to derive from.

### Properties

SPEC-TENANT-029 to 031 follow from these properties, and they extend SPEC-TENANT-022 and 023 from a request that reads
its tenant file to every request:

- A request reads the configuration cache, and writes to it, only under its own selected alias. Nothing else in a
  container, such as a current tenant kept for every request, holds tenant configuration between requests.
- A request keeps the configuration it first used, and every later tenant-dependent step of the request uses that
  copy, whatever happens to its tenant file, the configuration directory or the cache meanwhile (SPEC-TENANT-029).
- Only configuration read from a valid tenant file is written to the cache, under the alias the file is named for;
  a missing file, a broken file, an unusable directory and a default are never cached (SPEC-TENANT-030).
- A cached configuration lasts one cache lifetime from when the read of its tenant file began, however late it was
  written, and using it never extends that. SPEC-TENANT-028 relies on this.
- A request that finds a cached configuration of its selected alias within its lifetime resolves with it, and does not
  read its tenant file (SPEC-TENANT-031).
- A request that can't read the cache, because it is unavailable, reads its tenant file and ends with the outcome that
  file gives, so an unavailable cache alone never ends a request in failure (SPEC-TENANT-023).
- A request whose tenant file is missing or broken ends in failure only after it finds no cached configuration, so a
  file that is added or fixed resolves the next request that reads it.

### Named examples

Each example is one request for `springfield`, with a cache lifetime of 30 minutes. "Read 10 minutes ago" is when the
read of the cached configuration's tenant file began.

| Cache                               | Tenant file      | During the request       | Outcome                                 | Why                                               |
| ----------------------------------- | ---------------- | ------------------------ | --------------------------------------- | ------------------------------------------------- |
| Version 1, read 10 minutes ago      | Version 2        | Nothing                  | Resolved with version 1                 | A cached configuration within its lifetime        |
| Version 1, read 10 minutes ago      | Broken           | Nothing                  | Resolved with version 1                 | A cached configuration hides a broken file        |
| Version 1, read 40 minutes ago      | Version 2        | Nothing                  | Resolved with version 2                 | Past its lifetime, the file is read again         |
| Version 1, read 40 minutes ago      | Broken           | Nothing                  | Configuration failure                   | No cached configuration remains                   |
| Version 1, read 29 minutes ago, hit | Version 2        | Nothing                  | Resolved with version 2                 | A hit 1 minute ago didn't extend the lifetime     |
| Empty                               | Version 1        | File edited to version 2 | Version 1 at every step                 | A request keeps its first configuration           |
| Empty                               | Broken           | Nothing                  | Configuration failure                   | The failure is not cached                         |
| Empty, after the failure above      | Version 1, fixed | Nothing                  | Resolved with version 1                 | A fixed file resolves the next request            |
| Unavailable                         | Version 1        | Nothing                  | Resolved with version 1                 | An unavailable cache is a reason to read the file |
| Unavailable                         | Broken           | Nothing                  | Configuration failure                   | The file's own outcome                            |
| `riverside`'s version 1 only        | Version 1        | Nothing                  | Resolved with `springfield`'s version 1 | Another alias's entry is never read               |
