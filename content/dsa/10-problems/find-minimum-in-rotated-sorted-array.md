---
id: find-minimum-in-rotated-sorted-array
title: Find Minimum in Rotated Sorted Array
slug: /dsa/problems/find-minimum-in-rotated-sorted-array
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - binary-search
---

# Find Minimum in Rotated Sorted Array

## Problem

Given a sorted array rotated at an unknown pivot (all values distinct), find the minimum element.

## Approach

> **U:** Array was originally sorted, then rotated by some unknown pivot; all distinct integers; return minimum value (not index); always has exactly one minimum.
> **M:** "Rotated sorted array, find boundary" → Modified binary search: if `nums[m] > nums[r]`, min is in right half; else converge left (use `l < r`) (O(log n))
> **R:** Trace `[3,4,5,1,2]`: l=0,r=4,m=2(val=5)>nums[4]=2→l=3; m=3(val=1)≤nums[4]=2→r=3; l=r=3 → `nums[3]=1` ✓ · Edge: not rotated `[1,2,3]` → converges to index 0 ✓

**Key insight:** If `nums[m] > nums[r]`, the minimum is in the right half.

## Complexity

O(log n) time, O(1) space.

## Solution

```java
public int findMin(int[] nums) {
    int l = 0, r = nums.length - 1;
    while (l < r) {
        int m = l + (r - l) / 2;
        if (nums[m] > nums[r]) l = m + 1;
        else r = m;
    }
    return nums[l];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Search in Rotated Sorted Array | Medium | Find a target (not min) — check which half is sorted |
| Find Minimum in Rotated Sorted Array II | Hard | Same problem but with duplicates — may degrade to O(n) |
| Rotation Count in Sorted Array | Easy | Rotation count = index of minimum element |
