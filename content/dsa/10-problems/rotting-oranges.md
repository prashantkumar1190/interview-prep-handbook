---
id: rotting-oranges
title: Rotting Oranges
slug: /dsa/problems/rotting-oranges
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Rotting Oranges

## Problem

In a grid of fresh (1) and rotten (2) oranges, every minute each rotten orange rots its 4-adjacent fresh neighbors simultaneously. Return the minimum minutes until no fresh orange remains, or -1 if impossible.

## Approach

> **U:** Grid of 0 (empty), 1 (fresh), 2 (rotten); each minute, rotten oranges rot all 4-adjacent fresh ones simultaneously; return min minutes to rot all fresh, or -1 if impossible (isolated fresh orange).
> **M:** "Multi-source BFS — spread from all rotten simultaneously" → BFS level = elapsed minutes (O(m·n))
> **R:** `[[2,1,1],[1,1,0],[0,1,1]]`: enqueue both 2s; min 1: rot (0,1),(1,0); min 2: rot (0,2),(1,1); min 3: rot (2,1); min 4: rot (2,2); fresh=0 → `4` ✓ · Edge: fresh orange at (1,0) surrounded by 0s → `-1`

**Multi-source BFS.** Start from all rotten oranges simultaneously.

## Solution

```java
public int orangesRotting(int[][] grid) {
    int m = grid.length, n = grid[0].length, fresh = 0, minutes = 0;
    Queue<int[]> q = new LinkedList<>();
    for (int r = 0; r < m; r++) for (int c = 0; c < n; c++) {
        if (grid[r][c] == 2) q.offer(new int[]{r, c});
        else if (grid[r][c] == 1) fresh++;
    }
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!q.isEmpty() && fresh > 0) {
        minutes++;
        for (int i = q.size(); i > 0; i--) {
            int[] cur = q.poll();
            for (int[] d : dirs) {
                int nr = cur[0]+d[0], nc = cur[1]+d[1];
                if (nr>=0 && nr<m && nc>=0 && nc<n && grid[nr][nc] == 1) {
                    grid[nr][nc] = 2; fresh--; q.offer(new int[]{nr, nc});
                }
            }
        }
    }
    return fresh == 0 ? minutes : -1;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Walls and Gates | Medium | Same multi-source BFS — fill distances from all gates |
| 01 Matrix | Medium | Multi-source BFS from all 0s, find distance to nearest 0 |
| Shortest Path in Binary Matrix | Medium | Single-source BFS from (0,0) to (n-1,n-1) |
| Nearest Exit from Entrance in Maze | Medium | BFS from entrance, find nearest border cell |
