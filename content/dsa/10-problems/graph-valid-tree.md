---
id: graph-valid-tree
title: Graph Valid Tree
slug: /dsa/problems/graph-valid-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Graph Valid Tree

## Problem

Given n nodes labelled from 0 to n − 1 and a list of undirected edges, decide whether those edges make up a valid tree: every node connected, with no cycles.

## Approach

> **U:** n nodes labelled 0..n−1 and a list of undirected edges (no duplicates, no self-loops); return true if the edges form one tree.
> **M:** "Connected and acyclic" → a tree has exactly n − 1 edges; with that count, it only needs to have no cycle, which Union-Find detects (O(n·α(n)))
> **R:** n=5, edges `[[0,1],[0,2],[0,3],[1,4]]`: 4 edges = n−1; every union joins two different sets → `true` ✓ · n=5, edges `[[0,1],[1,2],[2,3],[1,3],[1,4]]`: 5 edges ≠ 4 → `false` ✓ · Edge: n=1, no edges → `true` ✓

A graph on n nodes is a tree exactly when it has n − 1 edges and no cycle (equivalently, n − 1 edges and connected). So reject anything without exactly n − 1 edges first. Then union the endpoints of each edge: if both endpoints already share a root, that edge closes a cycle. With n − 1 edges and no cycle, the graph is automatically connected.

## Complexity

O(n · α(n)) time, which is effectively linear; O(n) space.

## Solution

```java
public boolean validTree(int n, int[][] edges) {
    if (edges.length != n - 1) return false;
    int[] parent = new int[n];
    for (int i = 0; i < n; i++) parent[i] = i;
    for (int[] e : edges) {
        int a = find(parent, e[0]), b = find(parent, e[1]);
        if (a == b) return false;               // edge closes a cycle
        parent[a] = b;
    }
    return true;
}

private int find(int[] parent, int x) {
    while (parent[x] != x) {
        parent[x] = parent[parent[x]];          // path halving
        x = parent[x];
    }
    return x;
}
```
