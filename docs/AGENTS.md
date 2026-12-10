# Documentation guidance

Only three folders here are maintained:

- [`spec/`](spec/AGENTS.md): specs of the system's desired technical behavior.
- [`requirements/`](requirements/README.md): durable behavioral requirements.
- [`operations/`](operations/README.md): durable operations expectations.

Everything else under `docs/` is historical. These files capture the maintainer's intent from before the repository
had a strategy for agent context, and they will be rewritten as requirements, operations expectations and specs or
deleted.

- Read a historical file when writing or reviewing requirements, operations expectations or specs, or during a
  grilling session, to understand what was intended. Confirm anything you take from it with the person you are
  working with, or against the requirements, operations expectations and specs, which win where they differ.
- Do not keep a historical file in step with the code, and do not update it to match a change.
- Drift between a historical file and the code, the requirements or the specs is expected. Do not report it or file an
  issue for it.
