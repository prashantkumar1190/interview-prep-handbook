---
id: longest-increasing-path-in-a-matrix
title: Longest Increasing Path in a Matrix
slug: /dsa/problems/longest-increasing-path-in-a-matrix
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - 2d-dp
---

# Longest Increasing Path in a Matrix

## Problem

Given an m × n matrix of integers, return the length of the longest strictly increasing path. From a cell you may step to its four neighbours (up, down, left, right); diagonal moves and moving outside the grid are not allowed.

## Approach

> **U:** m × n grid of integers; move up, down, left or right (no diagonals, no wrapping); each step must go to a strictly larger value; return the length (cell count) of the longest such path.
> **M:** "Longest path, but values strictly increase so there are no cycles" → DFS from every cell with memoisation: the answer for a cell never changes (O(m·n))
> **R:** Grid `[[9,9,4],[6,6,8],[2,1,1]]`: from the 1 at (2,1): 1→2→6→9 = 4 cells; memo means each cell's best is computed once → `4` ✓ · Edge: all cells equal → no move is allowed → `1` ✓

Let `best(r, c)` be the longest increasing path that starts at cell (r, c): 1 plus the largest `best` among neighbours with a bigger value. Because every step goes to a strictly larger value, a path can never return to a cell, so there are no cycles and no visited set is needed; plain memoisation makes each cell's answer computed once. The result is the maximum `best` over all cells.

## Complexity

O(m·n) time (each cell is solved once and checks four neighbours), O(m·n) space for the memo and recursion.

## Solution

```java
private static final int[][] DIRS = {{1,0},{-1,0},{0,1},{0,-1}};

public int longestIncreasingPath(int[][] matrix) {
    int m = matrix.length, n = matrix[0].length, ans = 0;
    int[][] memo = new int[m][n];               // 0 = not computed yet
    for (int r = 0; r < m; r++)
        for (int c = 0; c < n; c++)
            ans = Math.max(ans, dfs(matrix, memo, r, c));
    return ans;
}

private int dfs(int[][] matrix, int[][] memo, int r, int c) {
    if (memo[r][c] != 0) return memo[r][c];
    int best = 1;
    for (int[] d : DIRS) {
        int nr = r + d[0], nc = c + d[1];
        if (nr >= 0 && nc >= 0 && nr < matrix.length && nc < matrix[0].length && matrix[nr][nc] > matrix[r][c])
            best = Math.max(best, 1 + dfs(matrix, memo, nr, nc));
    }
    return memo[r][c] = best;
}
```
