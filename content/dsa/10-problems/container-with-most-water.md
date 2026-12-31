---
id: container-with-most-water
title: Container With Most Water
slug: /dsa/problems/container-with-most-water
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - two-pointers
---

# Container With Most Water

## Problem

Given an array of heights representing vertical lines, find two lines that together with the x-axis form a container that holds the most water. Return the maximum amount of water.

## Approach

> **U:** Array of non-negative heights; n ≥ 2; maximize water area = `min(h[l], h[r]) * (r - l)`; return max area as int.
> **M:** "Move the shorter side — it's the binding constraint" → Two pointers converging, always advance shorter side (O(n))
> **R:** Trace `[1,8,6,2,5,4,8,3,7]`: l=0 h=1, r=8 h=7; area=min(1,7)×8=8; h[l]<h[r]→l++; l=1 h=8, r=8 h=7; area=min(8,7)×7=49; h[l]>h[r]→r-- ... → `49` ✓ · Edge: `[1,1]` → area=1 ✓

**Key insight:** Area = `min(height[l], height[r]) * (r - l)`. Always move the shorter side — the taller side can't help since width only shrinks.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public int maxArea(int[] height) {
    int l = 0, r = height.length - 1, maxArea = 0;
    while (l < r) {
        int area = Math.min(height[l], height[r]) * (r - l);
        maxArea = Math.max(maxArea, area);
        if (height[l] < height[r]) l++;
        else r--;
    }
    return maxArea;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Trapping Rain Water | Hard | Water trapped at every index, not just endpoints — prefix/suffix max needed |
| Largest Rectangle in Histogram | Hard | Monotonic stack; different shape of water (rectangle in bars) |
| Maximal Rectangle | Hard | 2D extension of histogram approach |
| Maximum Width Ramp | Medium | Different constraint — maximize index width `j - i` where `A[i] ≤ A[j]` |
| Swimming in Rising Water | Hard | Dijkstra or binary search; water level as constraint |
