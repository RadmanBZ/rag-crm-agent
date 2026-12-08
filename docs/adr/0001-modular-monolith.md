# ADR 0001: Modular monolith with feature modules and LLM ports

**Status:** accepted

## Context
One small team (or one engineer) builds and runs the product. The domain has clear areas
(auth, knowledge base, conversations, CRM, channels) that change at different speeds.

## Decision
A single deployable FastAPI service, organised by **feature module** (`app/modules/<feature>/`
with `api.py`, `service.py`, `schemas.py`). Cross-cutting code lives in `app/core` and `app/db`.
Vendor SDKs are only reachable through ports in `app/llm/ports.py`.

## Consequences
- One deploy, one database, simple local setup and fast tests.
- Module boundaries are explicit, so a module (e.g. channel webhooks) can be extracted into
  its own service later without rewriting business logic.
- Discipline is needed: modules call each other's `service` functions, never each other's tables.
