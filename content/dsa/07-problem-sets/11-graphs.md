---
id: dsa-problem-sets-graphs
title: Graphs
slug: /dsa/problem-sets/graphs
track: dsa
prerequisites: []
minutes: 19
tags: []
---

# Graphs

## Core Concepts

**Representations:**
- **Adjacency list:** `Map<Integer, List<Integer>> graph` — most common for sparse graphs
- **Adjacency matrix:** `int[][] adj` — for dense graphs or when edge weights needed

**Two traversal strategies:**
- **BFS** (queue): shortest path in unweighted graph, level-by-level exploration
- **DFS** (recursion or stack): connectivity, cycle detection, topological sort

**Visited tracking:** `boolean[] visited` or `Set<Integer>` — prevents infinite loops in cycles.

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Number of Islands](../10-problems/number-of-islands.md) | Medium |
| [Clone Graph](../10-problems/clone-graph.md) | Medium |
| [Max Area of Island](../10-problems/max-area-of-island.md) | Medium |
| [Pacific Atlantic Water Flow](../10-problems/pacific-atlantic-water-flow.md) | Medium |
| [Surrounded Regions](../10-problems/surrounded-regions.md) | Medium |
| [Rotting Oranges](../10-problems/rotting-oranges.md) | Medium |
| [Course Schedule](../10-problems/course-schedule.md) | Medium |
| [Course Schedule II](../10-problems/course-schedule-ii.md) | Medium |
| [Graph Valid Tree](../10-problems/graph-valid-tree.md) | Medium |
| [Number of Connected Components in an Undirected Graph](../10-problems/number-of-connected-components-in-an-undirected-graph.md) | Medium |
| [Redundant Connection](../10-problems/redundant-connection.md) | Medium |
| [Word Ladder](../10-problems/word-ladder.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"BFS vs DFS for finding if a path exists — which should you use?"*
   → Both work for existence. BFS finds the **shortest path** (fewest edges). DFS uses less memory on sparse graphs (O(h) vs O(w)). If the graph is very wide, DFS is better; if path length matters, BFS.

2. *"Union-Find vs BFS for connected components — when to use each?"*
   → Union-Find is better when you're processing edges one at a time (dynamic connectivity). BFS/DFS is better when you have an adjacency list and want a single-pass. Union-Find can handle online queries (is A connected to B?) in near-O(1).

3. *"Topological sort — when does it fail and what does that mean?"*
   → It fails when there's a cycle (DFS detects state=1 → cycle). The 3-state DFS (0/1/2) is essential. Kahn's algorithm (BFS) also detects cycles: if the final order doesn't include all nodes, there's a cycle.

4. *"Pacific Atlantic Water Flow — why do you BFS from the ocean boundaries inward?"*
   → We want cells that can reach BOTH oceans. Instead of doing DFS from each cell (O(m×n) starts each O(m×n) traversal = O(m²×n²)), reverse direction: BFS outward from ocean borders finds all reachable cells in O(m×n) each.

5. *"Can Union-Find detect directed cycles?"*
   → No. Union-Find only works for undirected graphs. For directed cycles, use the DFS 3-state approach.

**Algorithm selector:**

| Need | Algorithm |
|---|---|
| Shortest path (unweighted) | BFS |
| Any path / cycle detection (undirected) | DFS or Union-Find |
| Cycle detection (directed) | DFS 3-state |
| Topological order | DFS post-order or Kahn's BFS |
| Dynamic connectivity | Union-Find |
| All cells reachable from multiple sources | Multi-source BFS |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands II | Hard | Dynamic Union-Find (add islands one by one) |
| Shortest Path in Binary Matrix | Medium | BFS with 8-directional movement |
| Graph Valid Tree | Medium | n-1 edges + no cycle = valid tree |
| Alien Dictionary | Hard | Build graph from adjacent word pairs, topo sort |
| Critical Connections (Bridges) | Hard | Tarjan's algorithm — DFS with low-link values |

---

## Pattern Recognition

```
"Count connected components"           → BFS/DFS from each unvisited node
"Shortest path, unweighted"            → BFS
"Cycle detection, undirected"          → DFS or Union-Find (find same root)
"Cycle detection, directed"            → DFS 3-state (0=unseen, 1=in-stack, 2=done)
"Dependencies / ordering"              → Topological sort (DFS or Kahn's)
"Flow from borders inward"             → BFS from boundary nodes
"Multiple simultaneous BFS sources"    → Multi-source BFS (add all to queue first)
"Dynamic edge merging"                 → Union-Find with path compression
```
