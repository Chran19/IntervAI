---
title: Data Structures & Algorithms Interview Guide
category: technical
topic: dsa-algorithms
source: intervai-kb
---

## Core Data Structures & Complexity Trade-offs
- Arrays vs Linked Lists: contiguous cache locality O(1) random access vs O(1) head/tail insertion.
- Hash Maps / Sets: O(1) average lookup/insert; handle collisions via chaining or open addressing; worst-case O(n) under adversarial hashing.
- Trees & Heaps: Balanced BSTs (O(log n) ordered operations), Tries (prefix matching), Min/Max Heaps (top-k, priority scheduling, Dijkstra).
- Graphs: BFS (shortest unweighted path), DFS (cycle detection, topological sort), Dijkstra (non-negative weights), Union-Find (connected components).

## Problem-Solving Evaluation Signals
- Strong candidates clarify constraints (input size, duplicates, negative values), explain brute-force first, derive optimal time/space Big-O, and walk through edge cases (empty input, single element, cycles).
