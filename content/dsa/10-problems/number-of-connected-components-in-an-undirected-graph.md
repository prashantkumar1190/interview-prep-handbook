---
id: number-of-connected-components-in-an-undirected-graph
title: Number of Connected Components in an Undirected Graph
slug: /dsa/problems/number-of-connected-components-in-an-undirected-graph
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Number of Connected Components in an Undirected Graph

## Problem

Given n nodes labeled 0 through n-1 and a list of undirected edges, return the number of connected components in the graph.

## Approach

> **U:** n nodes labeled 0..n-1; list of undirected edges; return number of connected components; graph may be disconnected; no self-loops; edges may appear in any order.
> **M:** "Connected components, dynamic merging" → Union-Find with path compression; start with n, decrement each successful union (O(V + E·α(V)))
> **R:** `n=5, [[0,1],[1,2],[3,4]]`: union(0,1)→4; union(1,2)→3; union(3,4)→2; node 4 isolated → `2` ✓ · Edge: no edges → `n`; all connected → `1`

**Union-Find (Disjoint Set Union) approach.**

## Solution

```java
public int countComponents(int n, int[][] edges) {
    int[] parent = new int[n];
    for (int i = 0; i < n; i++) parent[i] = i;
    int components = n;
    for (int[] e : edges) {
        int pa = find(parent, e[0]), pb = find(parent, e[1]);
        if (pa != pb) { parent[pa] = pb; components--; }
    }
    return components;
}

private int find(int[] parent, int x) {
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Graph Valid Tree | Medium | n nodes, n-1 edges, no cycle, all connected → valid tree |
| Friend Circles (Number of Provinces) | Medium | Same union-find on adjacency matrix input |
| Accounts Merge | Medium | Union accounts sharing an email, then collect groups |
| Redundant Connection | Medium | Same union-find — detect which edge closes a cycle |
