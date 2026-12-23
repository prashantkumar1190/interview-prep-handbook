---
id: unique-paths
title: Unique Paths
slug: /dsa/problems/unique-paths
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Unique Paths

## Problem

A robot starts at the top-left corner of an m×n grid and can only move right or down. Count the number of unique paths to reach the bottom-right corner.

## Approach

> **U:** m×n grid; start top-left, reach bottom-right; can only move right or down; return count of unique paths; m,n ≥ 1.
> **M:** "Grid path count" → DP: dp[r][c] = dp[r-1][c] + dp[r][c-1]; optimize to 1D rolling array
> **R:** 2×3 grid: dp=[1,1,1]; r=1: dp[1]=1+1=2, dp[2]=2+1=3 → `3` ✓ · Edge: 1×1→1; 1×n→1 ✓

**`dp[r][c]` = number of paths to reach (r, c) from (0, 0).**

## Solution

```java
public int uniquePaths(int m, int n) {
    int[] dp = new int[n];
    Arrays.fill(dp, 1);
    for (int r = 1; r < m; r++)
        for (int c = 1; c < n; c++)
            dp[c] += dp[c - 1];
    return dp[n - 1];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Unique Paths II | Medium | Same grid DP — obstacles block cells (dp[i][j]=0 if obstacle) |
| Minimum Path Sum | Medium | Same grid traversal — minimize sum instead of count paths |
| Dungeon Game | Hard | Work backwards from bottom-right — min health needed |
| Out of Boundary Paths | Medium | Count paths that cross the boundary — O(m×n×max steps) DP |
