---
id: pacific-atlantic-water-flow
title: Pacific Atlantic Water Flow
slug: /dsa/problems/pacific-atlantic-water-flow
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - graphs
---

# Pacific Atlantic Water Flow

## Problem

Given an m×n grid of heights, find all cells from which rainwater can flow to both the Pacific Ocean (top/left border) and the Atlantic Ocean (bottom/right border). Water flows to adjacent cells with equal or lower height.

## Approach

> **U:** Grid of heights; Pacific touches top/left edges, Atlantic touches bottom/right edges; water flows to equal or lower adjacent cells; return all cells from which water can reach BOTH oceans.
> **M:** "Multi-source BFS from boundaries inward (reverse flow)" → BFS from each ocean's border up-gradient, then intersect (O(m·n))
> **R:** Seed Pacific BFS from top/left borders (flow uphill in reverse); seed Atlantic BFS from bottom/right borders; cells in both visited sets → answer ✓ · Edge: 1×1 grid → `[[0,0]]` (reaches both oceans)

**Two BFS from each ocean, mark reachable cells. Return intersection.**

## Solution

```java
public List<List<Integer>> pacificAtlantic(int[][] heights) {
    int m = heights.length, n = heights[0].length;
    boolean[][] pac = new boolean[m][n], atl = new boolean[m][n];
    Queue<int[]> pq = new LinkedList<>(), aq = new LinkedList<>();
    for (int i = 0; i < m; i++) { pq.offer(new int[]{i, 0}); pac[i][0] = true; aq.offer(new int[]{i, n-1}); atl[i][n-1] = true; }
    for (int j = 0; j < n; j++) { pq.offer(new int[]{0, j}); pac[0][j] = true; aq.offer(new int[]{m-1, j}); atl[m-1][j] = true; }
    bfs(heights, pq, pac); bfs(heights, aq, atl);
    List<List<Integer>> result = new ArrayList<>();
    for (int r = 0; r < m; r++) for (int c = 0; c < n; c++)
        if (pac[r][c] && atl[r][c]) result.add(Arrays.asList(r, c));
    return result;
}

private void bfs(int[][] h, Queue<int[]> q, boolean[][] visited) {
    int[][] dirs = {{1,0},{-1,0},{0,1},{0,-1}};
    while (!q.isEmpty()) {
        int[] cur = q.poll();
        for (int[] d : dirs) {
            int nr = cur[0]+d[0], nc = cur[1]+d[1];
            if (nr>=0 && nr<h.length && nc>=0 && nc<h[0].length && !visited[nr][nc] && h[nr][nc] >= h[cur[0]][cur[1]]) {
                visited[nr][nc] = true; q.offer(new int[]{nr, nc});
            }
        }
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of Islands | Medium | Single-source flood fill instead of multi-source from borders |
| Surrounded Regions | Medium | Multi-source BFS from borders, flip non-reachable interior cells |
| Swim in Rising Water | Hard | Dijkstra minimax instead of BFS — cost matters |
| Walls and Gates | Medium | Multi-source BFS — spread distance from gates outward |
