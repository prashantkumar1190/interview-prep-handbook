---
id: set-matrix-zeroes
title: Set Matrix Zeroes
slug: /dsa/problems/set-matrix-zeroes
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Set Matrix Zeroes

## Problem

Given an m×n integer matrix, if any element is 0, set its entire row and column to 0. Do this in-place using O(1) extra space.

## Approach

> **U:** m×n matrix; if any cell is 0, zero out its entire row and column in-place; O(1) extra space required.
> **M:** "In-place matrix modification with markers" → Use first row/col as flags; separately track if first row/col themselves need zeroing
> **R:** `[[1,1,1],[1,0,1],[1,1,1]]`: mark row 1 and col 1 in first row/col; zero out interior → `[[1,0,1],[0,0,0],[1,0,1]]` ✓ · Edge: all zeros→unchanged ✓

**Without O(mn) extra space:** Use first row and first column as markers. Handle the first row/column separately.

## Solution

```java
public void setZeroes(int[][] matrix) {
    int m = matrix.length, n = matrix[0].length;
    boolean firstRowZero = false, firstColZero = false;
    for (int j = 0; j < n; j++) if (matrix[0][j] == 0) firstRowZero = true;
    for (int i = 0; i < m; i++) if (matrix[i][0] == 0) firstColZero = true;
    // Use first row/col as markers
    for (int i = 1; i < m; i++) for (int j = 1; j < n; j++)
        if (matrix[i][j] == 0) { matrix[i][0] = 0; matrix[0][j] = 0; }
    // Zero out cells based on markers
    for (int i = 1; i < m; i++) for (int j = 1; j < n; j++)
        if (matrix[i][0] == 0 || matrix[0][j] == 0) matrix[i][j] = 0;
    if (firstRowZero) for (int j = 0; j < n; j++) matrix[0][j] = 0;
    if (firstColZero) for (int i = 0; i < m; i++) matrix[i][0] = 0;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Spiral Matrix | Medium | Traverse, not modify — same m×n matrix mechanics |
| Game of Life | Medium | In-place state transitions — encode two states in one cell |
| Number of Islands | Medium | DFS/BFS flood fill on a matrix |
| Find Valid Matrix Given Row and Column Sums | Medium | Construct a matrix satisfying constraints |
