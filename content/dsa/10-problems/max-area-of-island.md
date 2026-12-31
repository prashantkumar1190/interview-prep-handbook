---
id: max-area-of-island
title: Max Area of Island
slug: /dsa/problems/max-area-of-island
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Max Area of Island

## Problem

Given a binary 2D grid, return the maximum area of an island (group of connected 1s). Return 0 if there is no island. Each cell connects 4-directionally.

## Approach

> **U:** Grid of 0 (water) and 1 (land); 4-directionally connected; return max island area (cell count); can modify in-place to mark visited; return 0 if no land.
> **M:** "Grid DFS flood fill returning size" → DFS marking visited as 0, accumulate count (O(m·n))
> **R:** Grid `[[0,1,0],[1,1,0],[0,1,0]]`: DFS from (0,1) → visits (0,1),(1,0),(1,1),(2,1) = area 4 → `4` ✓ · Edge: all 0 → `0`; single 1 → `1`

**DFS flood fill returning size.**

## Solution

```java
public int maxAreaOfIsland(int[][] grid) {
    int maxArea = 0;
    for (int r = 0; r < grid.length; r++)
        for (int c = 0; c < grid[0].length; c++)
            maxArea = Math.max(maxArea, dfs(grid, r, c));
    return maxArea;
}

private int dfs(int[][] grid, int r, int c) {
    if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length || grid[r][c] == 0) return 0;
    grid[r][c] = 0;
    return 1 + dfs(grid, r+1, c) + dfs(grid, r-1, c) + dfs(grid, r, c+1) + dfs(grid, r, c-1);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands | Medium | Count distinct islands, don't track size |
| Surrounded Regions | Medium | Flip enclosed regions in-place after BFS from borders |
| Coloring a Border | Medium | BFS flood fill that only marks outer border cells |
| Count Sub Islands | Medium | Two-grid flood fill — island in grid2 must fully overlap grid1 |
