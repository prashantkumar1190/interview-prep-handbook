---
id: dsa-graphs-overview
title: Module 04 — Graphs
slug: /dsa/graphs/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 04 — Graphs

## Concepts

### Representations
- Adjacency list vs adjacency matrix — when each is better
- Edge list — when it appears in problems

### BFS
- Level-by-level traversal, uses a queue
- Finds shortest path in unweighted graphs
- Use when: shortest path, minimum steps, spreading from a source

### DFS
- Goes deep before backtracking, uses stack (or recursion)
- Use when: cycle detection, path existence, connected components, topological sort

### Union-Find (Disjoint Sets)
- Track which elements belong to the same component
- Path compression + union by rank → near O(1) operations
- Use when: dynamic connectivity, cycle detection in undirected graphs, Kruskal's MST

### Topological Sort
- Order nodes such that all edges point forward
- Only possible in DAGs (directed acyclic graphs)
- Kahn's algorithm (BFS-based) or DFS-based
- Use when: task scheduling, dependency resolution, course prerequisites

### Shortest Path
- Dijkstra: single source, non-negative weights — O((V+E) log V) with min-heap
- Bellman-Ford: handles negative weights, detects negative cycles — O(VE)
- Floyd-Warshall: all pairs shortest path — O(V³)

## Key Questions When Seeing a Graph Problem

1. Directed or undirected?
2. Weighted or unweighted?
3. Am I finding a path, counting components, or ordering nodes?

## Practice Problems

**BFS/DFS:**
- Number of Islands
- Clone Graph
- Pacific Atlantic Water Flow
- Word Ladder (BFS — shortest path in disguise)
- Course Schedule (cycle detection)

**Union-Find:**
- Number of Connected Components
- Redundant Connection
- Accounts Merge

**Topological Sort:**
- Course Schedule II
- Alien Dictionary

**Dijkstra:**
- Network Delay Time
- Cheapest Flights Within K Stops
