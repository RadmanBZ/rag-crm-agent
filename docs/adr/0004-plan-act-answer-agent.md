# ADR 0004: "Plan, act, answer" agent instead of an open-ended agent loop

**Status:** accepted

## Context
The agent must look up orders, open tickets and capture leads. Open-ended agent loops
(model calls tools repeatedly until it decides to stop) are hard to bound in latency and cost,
and their final answer is free text that is hard to verify.

## Decision
Each customer message goes through three fixed steps:
1. **Plan:** one function-calling request. The model may pick zero or more tools
   (capped at 3 per turn).
2. **Act:** tools run in our code, inside a tenant-scoped transaction (RLS applies) and each in
   a savepoint, so one failing tool never breaks the others. Bad arguments become error results.
3. **Answer:** tool results and retrieved chunks become one numbered list of sources, and the
   same structured, citation-validated answer path as plain RAG is used.

## Consequences
- Worst case is exactly two LLM calls per message: predictable latency and cost.
- Tool output is cited like a document, so "your order is out for delivery" is traceable.
- Multi-step chains (tool B needs tool A's output) are not supported yet. When a real use case
  appears, the planner can be called a second time with the first results.
- The model never writes to the database directly; tools validate and normalise every argument.
