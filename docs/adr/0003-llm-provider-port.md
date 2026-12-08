# ADR 0003: LLM provider behind a port, with structured output

**Status:** accepted

## Context
Model names, prices and providers change every few months. Tests and CI must not depend on a
paid API or on non-deterministic output.

## Decision
- Features depend on `EmbeddingProvider` and `ChatModel` protocols, not on a vendor SDK.
- `GeminiEmbeddings` / `GeminiChatModel` are the production adapters; model ids come from env vars.
- `Fake*` adapters are deterministic and offline. CI runs the full API flow with them.
- The chat model returns a typed `GroundedAnswer` (JSON schema / structured output), not free text.
  The service never trusts it blindly: cited indices are validated against what was actually
  retrieved, and an answer with no valid citation is replaced by a hand-off message.

## Consequences
- Switching to OpenAI or Claude means writing one adapter.
- Answer quality is measured separately with an evaluation set against the real model.
