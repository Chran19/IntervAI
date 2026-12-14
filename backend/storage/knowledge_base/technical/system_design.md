---
title: System Design & Scalability Fundamentals
category: technical
topic: system-design
source: intervai-kb
---

## Scalability Patterns
- Vertical vs horizontal scaling, stateless application tiers behind a load balancer, and read replicas for read-heavy workloads.
- Asynchronous processing via message queues (e.g., background jobs for email, indexing, or heavy LLM workflows) to keep API latency low.
- Sharding/partitioning strategies (hash vs range), consistent hashing, and handling hot keys.

## Reliability & Fault Tolerance
- Timeouts, bounded retries with exponential backoff + jitter, circuit breakers, and idempotency keys for safe retries.
- Rate limiting algorithms: Token Bucket, Leaky Bucket, Sliding Window.
- Observability: structured logging, latency percentiles (p50/p95/p99), error rates, and health/readiness probes.
