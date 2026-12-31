---
id: detect-squares
title: Detect Squares
slug: /dsa/problems/detect-squares
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Detect Squares

## Problem

You have a data structure that supports adding points and counting axis-aligned squares. For a count(point) query, return the number of ways to choose three other points from the added points such that all four points form an axis-aligned square. Points with the same coordinates may be added multiple times.

## Approach

> **U:** Stream of add/count operations; count axis-aligned squares where all 4 corners exist; points can be added multiple times (counts matter); queries may hit a point with no valid squares.
> **M:** "Geometric property with HashMap-based coordinate lookup" → For each diagonal point, check if other two corners exist using frequency maps; multiply counts
> **R:** add(3,10), add(11,2), add(3,2); count(11,10): diagonal=(3,2), need (11,2)✓ and (3,10)✓ → count=`1` ✓ · Edge: collinear points (same x or y) → skip (not a valid square diagonal) ✓

**Count points.** For each query point P, iterate over all points with same x to find diagonally opposite corners.

## Solution

```java
class DetectSquares {
    private Map<Integer, Map<Integer, Integer>> xMap = new HashMap<>();  // x → {y → count}
    private List<int[]> points = new ArrayList<>();

    public void add(int[] point) {
        int x = point[0], y = point[1];
        xMap.computeIfAbsent(x, k -> new HashMap<>()).merge(y, 1, Integer::sum);
        points.add(point);
    }

    public int count(int[] point) {
        int px = point[0], py = point[1], total = 0;
        Map<Integer, Integer> col = xMap.getOrDefault(px, new HashMap<>());
        for (int[] p : points) {
            int x = p[0], y = p[1];
            if (Math.abs(py - y) != Math.abs(px - x) || x == px || y == py) continue;
            total += col.getOrDefault(y, 0)
                   * xMap.getOrDefault(x, new HashMap<>()).getOrDefault(py, 0);
        }
        return total;
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Square | Medium | Check if 4 points form a square — distances + diagonal |
| Max Points on a Line | Hard | GCD-normalized slope as HashMap key |
| Line Reflection | Medium | Check if points are symmetric about a vertical line |
| Count Lattice Points Inside a Circle | Medium | Enumerate integer points within circle radius |
