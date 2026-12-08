import os

os.environ.setdefault("LLM_PROVIDER", "fake")
os.environ.setdefault("ENV", "test")
os.environ.setdefault("JWT_SECRET", "test-secret-that-is-long-enough-for-hs256")
# Hashing embeddings in fake mode give lower absolute similarity than real models.
os.environ.setdefault("RETRIEVAL_MIN_SCORE", "0.1")
