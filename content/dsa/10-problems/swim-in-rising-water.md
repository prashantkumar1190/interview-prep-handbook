---
id: swim-in-rising-water
title: Swim in Rising Water
slug: /dsa/problems/swim-in-rising-water
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - advanced-graphs
---

# Swim in Rising Water

## Problem

In an n×n grid where each cell has a unique elevation, find the minimum time t such that you can travel from the top-left to the bottom-right. At time t, you can only enter cells with elevation ≤ t.

## Approach

> **U:** n×n grid where `grid[r][c]` = elevation (permutation of 0..n²-1); at time t, can swim in cells with elevation ≤ t; move 4-directionally; find minimum t to travel from (0,0) to (n-1,n-1).
> **M:** "Minimum bottleneck path (minimax — min of max elevation)" → Modified Dijkstra where cost=max elevation on path so far (O(n² log n))
> **R:** Grid `[[0,2],[1,3]]`: path (0,0)→(0,1)→(1,1): max(0,2,3)=3; path (0,0)→(1,0)→(1,1): max(0,1,3)=3; answer → `3` ✓ · Edge: n=1 → return `grid[0][0]`

**Modified Dijkstra:** Treat each cell's value as the cost. Find min-max path from (0,0) to (n-1,n-1).

## Solution

```java
public int swimInWater(int[][] grid) {
    int n = grid.length;
    int[][] dist = new int[n][n];
    for (int[] row : dist) Arrays.fill(row, Integer.MAX_VALUE);
    dist[0][0] = grid[0][0];
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> a[0] - b[0]);
    heap.offer(new int[]{grid[0][0], 0, 0});
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!heap.isEmpty()) {
        int[] cur = heap.poll();
        int t = cur[0], r = cur[1], c = cur[2];
        if (r == n-1 && c == n-1) return t;
        if (t > dist[r][c]) continue;
        for (int[] d : dirs) {
            int nr = r+d[0], nc = c+d[1];
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                int newT = Math.max(t, grid[nr][nc]);
                if (newT < dist[nr][nc]) { dist[nr][nc] = newT; heap.offer(new int[]{newT, nr, nc}); }
            }
        }
    }
    return -1;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path with Minimum Effort | Medium | Same minimax Dijkstra — minimize max height difference between cells |
| Minimum Cost to Reach Destination in Time | Hard | DP with time constraint + Dijkstra hybrid |
| Pacific Atlantic Water Flow | Medium | Multi-source BFS from borders, no minimax needed |
| Trapping Rain Water II | Hard | 3D elevation map — min-heap BFS from borders inward |
