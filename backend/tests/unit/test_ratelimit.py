import pytest

from app.core.ratelimit import TokenBucket, TooManyRequests


def test_bucket_allows_burst_then_limits() -> None:
    b = TokenBucket(rate_per_min=1, burst=3)
    for _ in range(3):
        b.hit("k")
    with pytest.raises(TooManyRequests):
        b.hit("k")
    b.hit("other")  # keys are independent


def test_bucket_memory_is_bounded() -> None:
    b = TokenBucket(rate_per_min=60, burst=1, max_keys=10)
    for i in range(100):
        b.hit(str(i))
    assert len(b._buckets) == 10
