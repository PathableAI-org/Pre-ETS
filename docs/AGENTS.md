# Documentation guidance

Agents read three folders here:

- [`spec/`](spec/AGENTS.md): specs of the system's desired technical behavior.
- [`requirements/`](requirements/README.md): durable behavioral requirements.
- [`operations/`](operations/README.md): durable operations expectations.

Where they differ from any other file here, they win.

The engineering guides under `engineering/` are written for people. Do not read them by default; the root
[AGENTS.md](../AGENTS.md) names the agent-facing owner of each topic.

Any other file here is not maintained and is not agent guidance. Do not keep it in step with the code, and do not
report or file an issue for drift between it and the code, the requirements or the specs.
