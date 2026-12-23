---
id: spiral-matrix
title: Spiral Matrix
slug: /dsa/problems/spiral-matrix
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Spiral Matrix

## Problem

Given an m×n matrix, return all elements in spiral order (clockwise, starting from top-left corner).

## Approach

> **U:** m×n matrix (can be non-square); return all elements in spiral clockwise order starting top-left; at least one element.
> **M:** "Matrix traversal with shrinking boundaries" → Track top/bottom/left/right; peel one full ring per while-loop iteration
> **R:** `[[1,2,3],[4,5,6],[7,8,9]]`: top row [1,2,3]; right col [6,9]; bottom row rev [8,7]; left col rev [4]; center [5] → `[1,2,3,6,9,8,7,4,5]` ✓ · Edge: single row→return in order ✓

**Simulate:** peel layers by tracking boundaries top/bottom/left/right.

## Solution

```java
public List<Integer> spiralOrder(int[][] matrix) {
    List<Integer> result = new ArrayList<>();
    int top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;
    while (top <= bottom && left <= right) {
        for (int c = left; c <= right; c++) result.add(matrix[top][c]);
        top++;
        for (int r = top; r <= bottom; r++) result.add(matrix[r][right]);
        right--;
        if (top <= bottom) { for (int c = right; c >= left; c--) result.add(matrix[bottom][c]); bottom--; }
        if (left <= right) { for (int r = bottom; r >= top; r--) result.add(matrix[r][left]); left++; }
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Spiral Matrix II | Medium | Generate n×n matrix filled in spiral order — same boundary logic |
| Rotate Image | Medium | In-place 90° rotation — transpose + reverse rows |
| Set Matrix Zeroes | Medium | Mark rows/cols to zero — use first row/col as flags |
| Diagonal Traverse | Medium | Zigzag traversal of matrix diagonals |
