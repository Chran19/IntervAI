---
title: Backend API, Caching & Databases Guide
category: technical
topic: backend-apis-redis-sql
source: intervai-kb
---

## REST API Design & Security
- Core concepts: Stateless HTTP semantics, idempotent PUT/DELETE vs non-idempotent POST, status codes (200/201/400/401/403/404/409/429/5xx).
- Security essentials: JWT signature verification and expiry, bcrypt/Argon2 password hashing, parameterized SQL queries to prevent SQL injection, rate limiting, and least-privilege resource ownership checks.
- Strong answer signals: Explains trade-offs (e.g., JWT statelessness vs revocation lists), pagination (offset vs cursor), and validation boundaries.

## Redis Caching & Persistence
- Caching patterns: Cache-aside (lazy loading), write-through, and write-behind.
- Cache invalidation & edge cases: TTLs, explicit invalidation on writes, cache stampede mitigation (mutex/jitter), and eviction policies (LRU/LFU).
- Persistence: RDB (point-in-time snapshots) vs AOF (append-only log for durability).

## Relational Databases & Indexing
- B-Tree indexes speed up equality and range lookups on selective columns at the cost of extra write overhead and storage.
- Composite index column order matters (leftmost prefix rule).
- Troubleshooting slow queries: `EXPLAIN ANALYZE`, avoiding `SELECT *`, fixing N+1 query loops, connection pooling, and avoiding full table scans on unindexed foreign keys or predicates.
