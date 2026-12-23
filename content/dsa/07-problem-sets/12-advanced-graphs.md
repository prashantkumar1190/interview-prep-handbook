---
id: dsa-problem-sets-advanced-graphs
title: Advanced Graphs
slug: /dsa/problem-sets/advanced-graphs
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Advanced Graphs

## Core Concepts

**When to use which algorithm:**

| Algorithm | Use Case | Complexity |
|---|---|---|
| Dijkstra | Shortest path, non-negative weights | O((V+E) log V) |
| Bellman-Ford | Shortest path, negative weights / detect negative cycle | O(VE) |
| Prim / Kruskal | Minimum Spanning Tree | O(E log E) |
| Topological Sort | DAG ordering (prerequisite problems) | O(V+E) |
| Hierholzer | Eulerian path / circuit | O(E) |

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Reconstruct Itinerary](../10-problems/reconstruct-itinerary.md) | Hard |
| [Min Cost to Connect All Points](../10-problems/min-cost-to-connect-all-points.md) | Medium |
| [Network Delay Time](../10-problems/network-delay-time.md) | Medium |
| [Swim in Rising Water](../10-problems/swim-in-rising-water.md) | Hard |
| [Alien Dictionary](../10-problems/alien-dictionary.md) | Hard |
| [Cheapest Flights Within K Stops](../10-problems/cheapest-flights-within-k-stops.md) | Medium |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Dijkstra vs Bellman-Ford — when do you pick each?"*
   → Dijkstra: non-negative weights only, O((V+E) log V). Bellman-Ford: handles negative edges, O(V×E). Bellman-Ford also detects negative cycles (if distance still decreases after V-1 rounds). For the K-stops problem, Bellman-Ford is preferred because we naturally bound to k+1 rounds.

2. *"Reconstruct Itinerary — why post-order and why insert at front?"*
   → Hierholzer's algorithm for Eulerian path: a node with no more outgoing edges must go at the end of the path. Post-order DFS appends to the front, building the path backwards. Using `LinkedList.addFirst` gives O(1) insertion vs O(n) for ArrayList.

3. *"Min Cost to Connect All Points — why Prim's instead of Kruskal's?"*
   → Both give O(n² log n) for dense graphs. Prim's works without sorting all edges first, using a greedy heap. For the Manhattan distance graph (fully connected), Kruskal requires generating all O(n²) edges first; Prim's lazily discovers them.

4. *"Alien Dictionary — what happens if two characters have no defined order?"*
   → Any valid topological ordering works — they're independent. If the result has fewer chars than the full alphabet (or fewer than seen in the input), there's a cycle → return "".

5. *"Swim in Rising Water — why model as Dijkstra instead of BFS?"*
   → BFS finds shortest path by hops. Here the "cost" is the max elevation on a path (minimax), not the sum. Dijkstra's greedy (always expand the min-cost frontier) correctly finds the minimum bottleneck path.

**Algorithm complexity summary:**

| Algorithm | Time | Space | Use Case |
|---|---|---|---|
| Dijkstra | O((V+E) log V) | O(V) | Non-negative weights, shortest path |
| Bellman-Ford | O(V×E) | O(V) | Negative edges, detect neg. cycles |
| Prim's MST | O(E log V) | O(V) | Minimum spanning tree |
| Kruskal's MST | O(E log E) | O(V) | MST when edges sorted |
| Hierholzer | O(V+E) | O(E) | Eulerian path/circuit |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path with Minimum Effort | Medium | Dijkstra minimax (min of max edge weight) |
| Minimum Spanning Tree (Generic) | Medium | Prim's or Kruskal's |
| Find the City with Fewest Reachable Neighbors | Medium | Floyd-Warshall or Dijkstra from each node |
| Course Schedule III | Hard | Greedy with max-heap (maximize courses taken) |
| Parallel Courses II | Hard | Bitmask DP on topological order |

---

## Pattern Recognition

```
"Shortest path, weighted non-negative"   → Dijkstra min-heap
"Shortest path, negative edges"          → Bellman-Ford
"Exactly k hops / stops"                 → Bellman-Ford, one round per hop
"Connect all points, min total cost"     → Prim's or Kruskal's MST
"Eulerian path / visit every edge once"  → Hierholzer's post-order DFS
"Find valid topological order"           → DFS or Kahn's BFS
"All-pairs shortest path"                → Floyd-Warshall O(V³)
```
