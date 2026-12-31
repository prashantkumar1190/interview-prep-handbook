---
id: min-cost-to-connect-all-points
title: Min Cost to Connect All Points
slug: /dsa/problems/min-cost-to-connect-all-points
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - advanced-graphs
---

# Min Cost to Connect All Points

## Problem

Given an array of 2D points, return the minimum cost to connect all points, where the cost between two points is their Manhattan distance. Each pair of points must eventually be connected (directly or indirectly).

## Approach

> **U:** Array of 2D points; cost between two points = Manhattan distance; connect ALL n points with minimum total cost (always possible, fully connected graph); return that total cost.
> **M:** "Minimum spanning tree, dense graph" → Prim's greedy with min-heap; start from any point; always pick cheapest edge to unvisited node (O(n² log n))
> **R:** 3 points `[[0,0],[2,2],[3,10]]`: dist(0→1)=4, dist(0→2)=13, dist(1→2)=9; MST: pick 0→1 (4), then 1→2 (9), total=13 ✓ · Edge: single point → `0`; two points → their Manhattan distance

**Prim's algorithm:** Greedily grow the MST by always adding the cheapest edge from the current set.

## Solution

```java
public int minCostConnectPoints(int[][] points) {
    int n = points.length;
    boolean[] inMST = new boolean[n];
    int[] minCost = new int[n];
    Arrays.fill(minCost, Integer.MAX_VALUE);
    minCost[0] = 0;
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{0, 0});  // [cost, node]
    int total = 0;
    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int cost = cur[0], node = cur[1];
        if (inMST[node]) continue;
        inMST[node] = true;
        total += cost;
        for (int next = 0; next < n; next++) {
            if (!inMST[next]) {
                int dist = Math.abs(points[node][0] - points[next][0]) + Math.abs(points[node][1] - points[next][1]);
                heap.offer(new int[]{dist, next});
            }
        }
    }
    return total;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Connecting Cities with Minimum Cost | Medium | Kruskal's on explicit edge list instead of implicit dense graph |
| Find Critical and Pseudo-Critical Edges in MST | Hard | Classify each edge as critical, pseudo-critical, or neither |
| Network Delay Time | Medium | Dijkstra single-source shortest path, not MST |
| Minimum Spanning Tree (Generic) | Medium | Same Kruskal's or Prim's on explicit weighted graph |
