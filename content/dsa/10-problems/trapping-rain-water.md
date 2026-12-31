---
id: trapping-rain-water
title: Trapping Rain Water
slug: /dsa/problems/trapping-rain-water
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - two-pointers
---

# Trapping Rain Water

## Problem

Given an elevation map represented as an array of non-negative integers, compute how much water can be trapped after raining.

## Approach

> **U:** Array of non-negative heights (can be zero); compute total trapped water units; return int; O(n) time, O(1) space preferred.
> **M:** "Water at i = min(maxLeft, maxRight) - height[i]" → Two pointers tracking running max each side; advance the smaller side (O(n) O(1))
> **R:** Trace `[0,1,0,2,1,0,1,3,2,1,2,1]`: l=0 maxL=0, r=11 maxR=1; maxL≤maxR → l++, maxL=max(0,1)=1, water+=1-1=0; continue advancing... → `6` ✓ · Edge: `[3,0,0,2,0,4]` → 10 units ✓

**Key insight:** Water at index `i` = `min(maxLeft, maxRight) - height[i]`. Move the smaller side — it's the binding constraint.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public int trap(int[] height) {
    int l = 0, r = height.length - 1;
    int maxL = height[l], maxR = height[r];
    int water = 0;
    while (l < r) {
        if (maxL <= maxR) {
            l++;
            maxL = Math.max(maxL, height[l]);
            water += maxL - height[l];
        } else {
            r--;
            maxR = Math.max(maxR, height[r]);
            water += maxR - height[r];
        }
    }
    return water;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Container With Most Water | Medium | Two endpoints only; no bars in between affect water |
| Product of Array Except Self | Medium | Same two-pass (prefix/suffix) strategy applied to products |
| Largest Rectangle in Histogram | Hard | Monotonic stack; find the max area rectangle instead of water |
| Maximum Width Ramp | Medium | Two pointers for index distance, not water units |
| Maximal Rectangle | Hard | 2D extension combining histogram and trapping water ideas |
