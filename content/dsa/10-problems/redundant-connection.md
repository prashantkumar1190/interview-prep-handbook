---
id: redundant-connection
title: Redundant Connection
slug: /dsa/problems/redundant-connection
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Redundant Connection

## Problem

Given a connected undirected graph with n nodes and n edges (exactly one edge is redundant), find and return the edge that can be removed so the result is a tree. If multiple answers exist, return the last one in the input.

## Approach

> **U:** Undirected graph — n nodes and n edges (tree + exactly one extra edge); return the last edge that creates a cycle; if multiple valid answers, return the one appearing last in the input array; nodes are 1-indexed.
> **M:** "Cycle detection via Union-Find" → process edges in order; if both endpoints share a root → this edge is redundant (O(n·α(n)))
> **R:** `[[1,2],[1,3],[2,3]]`: union(1,2)→ok; union(1,3)→ok; union(2,3)→find(2)=find(3)=1 (same root) → return `[2,3]` ✓ · Edge: `[[1,2],[2,3],[3,1]]` → last edge `[3,1]` forms cycle → `[3,1]`

**Union-Find: return the edge that creates a cycle.**

## Solution

```java
public int[] findRedundantConnection(int[][] edges) {
    int n = edges.length;
    int[] parent = new int[n + 1];
    for (int i = 1; i <= n; i++) parent[i] = i;
    for (int[] e : edges) {
        int pa = find(parent, e[0]), pb = find(parent, e[1]);
        if (pa == pb) return e;
        parent[pa] = pb;
    }
    return new int[]{};
}

private int find(int[] parent, int x) {
    while (parent[x] != x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Connected Components | Medium | Count components using the same union-find template |
| Graph Valid Tree | Medium | Check n-1 edges + no cycle = valid tree |
| Redundant Connection II | Hard | Directed graph variant — handle two-parent and cycle cases |
| Most Stones Removed with Same Row or Column | Medium | Union-find grouping stones by shared row/column |
