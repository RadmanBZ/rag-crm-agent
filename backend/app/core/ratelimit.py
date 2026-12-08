"""Small in-process token bucket for public endpoints.

Good enough for a single instance (Render free tier). With several instances this moves to
Redis (same interface), see the roadmap.
"""

import time
from collections import OrderedDict

from app.core.errors import DomainError


class TooManyRequests(DomainError):
    status_code = 429
    code = "rate_limited"


class TokenBucket:
    def __init__(self, rate_per_min: float, burst: int, max_keys: int = 10_000) -> None:
        self.rate = rate_per_min / 60.0
        self.burst = burst
        self.max_keys = max_keys
        self._buckets: OrderedDict[str, tuple[float, float]] = OrderedDict()

    def hit(self, key: str) -> None:
        now = time.monotonic()
        tokens, last = self._buckets.pop(key, (float(self.burst), now))
        tokens = min(self.burst, tokens + (now - last) * self.rate)
        if tokens < 1:
            self._buckets[key] = (tokens, now)
            raise TooManyRequests("Too many messages, please slow down")
        self._buckets[key] = (tokens - 1, now)
        while len(self._buckets) > self.max_keys:  # bounded memory
            self._buckets.popitem(last=False)
