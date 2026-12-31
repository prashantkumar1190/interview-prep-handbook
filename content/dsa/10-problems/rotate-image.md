---
id: rotate-image
title: Rotate Image
slug: /dsa/problems/rotate-image
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Rotate Image

## Problem

You are given an n×n 2D matrix representing an image. Rotate the image 90° clockwise in-place (do not allocate another 2D matrix).

## Approach

> **U:** n×n matrix; rotate 90° clockwise in-place; n ≥ 1; confirm clockwise (not counterclockwise).
> **M:** "In-place matrix transform" → Transpose (swap matrix[i][j] with matrix[j][i]) then reverse each row
> **R:** `[[1,2,3],[4,5,6],[7,8,9]]`: transpose→`[[1,4,7],[2,5,8],[3,6,9]]`; reverse rows→`[[7,4,1],[8,5,2],[9,6,3]]` ✓ · Edge: n=1→unchanged ✓

**Rotate 90° clockwise = transpose + reverse each row.**

## Solution

```java
public void rotate(int[][] matrix) {
    int n = matrix.length;
    // Step 1: Transpose (swap across main diagonal)
    for (int i = 0; i < n; i++)
        for (int j = i + 1; j < n; j++) {
            int tmp = matrix[i][j]; matrix[i][j] = matrix[j][i]; matrix[j][i] = tmp;
        }
    // Step 2: Reverse each row
    for (int[] row : matrix) {
        int l = 0, r = row.length - 1;
        while (l < r) { int tmp = row[l]; row[l++] = row[r]; row[r--] = tmp; }
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Transpose Matrix | Easy | Only step 1 of rotate — swap across diagonal |
| Spiral Matrix | Medium | Traverse in spiral order using shrinking boundaries |
| Flip Image | Easy | Reverse each row then complement each bit |
| Rotate Array | Medium | Rotate 1D array by k positions — reverse three times |
