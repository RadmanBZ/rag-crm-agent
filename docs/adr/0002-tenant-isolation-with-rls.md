# ADR 0002: Tenant isolation with Postgres Row-Level Security

**Status:** accepted

## Context
Many businesses share one database. A single forgotten `WHERE tenant_id = ...` would leak one
customer's documents or conversations to another, which is the worst failure this product can have.

## Decision
- Every tenant-owned table has `tenant_id` and an RLS policy
  `tenant_id = current_setting('app.tenant_id')::uuid`, with `FORCE ROW LEVEL SECURITY`.
- Each request transaction runs `SET LOCAL ROLE app_tenant` (an unprivileged `NOLOGIN` role) and
  `set_config('app.tenant_id', <id>, true)`. Both are transaction-local, so pooled connections
  cannot leak context between requests.
- If the setting is missing, the policy matches **no rows** (fail closed).
- `system_session()` without RLS is used only for signup and the login lookup.

## Consequences
- Isolation is enforced by the database and covered by tests that run deliberately unfiltered
  queries (`tests/integration/test_tenant_isolation.py`).
- Application queries stay readable: no tenant filter boilerplate in every repository call.
- Slight per-transaction overhead (two statements), negligible next to an LLM call.
