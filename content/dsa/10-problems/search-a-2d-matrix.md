---
id: search-a-2d-matrix
title: Search a 2D Matrix
slug: /dsa/problems/search-a-2d-matrix
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - binary-search
---

# Search a 2D Matrix

## Problem

Given an m×n matrix where rows and columns are both sorted (each row's first element > previous row's last), return true if target exists in the matrix.

## Approach

> **U:** Rows and columns both sorted (each row's first > previous row's last); return bool; matrix non-empty; target may not exist.
> **M:** "2D sorted matrix acts as a flat sorted array" → Binary search on virtual index, `row=mid/cols, col=mid%cols` (O(log(m·n)))
> **R:** Trace `[[1,3,5,7],[10,11,16,20],[23,30,34,60]], target=3`: l=0,r=11,m=5→matrix[1][1]=11>3→r=4; m=2→matrix[0][2]=5>3→r=1; m=0→1<3→l=1; m=1→matrix[0][1]=3 → `true` ✓

Treat as one flat sorted array. `index / cols` = row, `index % cols` = column.

## Complexity

O(log(m·n)) time, O(1) space.

## Solution

```java
public boolean searchMatrix(int[][] matrix, int target) {
    int rows = matrix.length, cols = matrix[0].length;
    int l = 0, r = rows * cols - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        int val = matrix[m / cols][m % cols];
        if (val == target) return true;
        else if (val < target) l = m + 1;
        else r = m - 1;
    }
    return false;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Search a 2D Matrix II | Medium | Rows and cols sorted independently — start from top-right corner |
| Binary Search Classic | Easy | Same algorithm, just 1D |
| Find Minimum in Rotated Sorted Array | Medium | Binary search on a different invariant — no 2D mapping needed |
