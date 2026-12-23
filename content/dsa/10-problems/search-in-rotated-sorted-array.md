---
id: search-in-rotated-sorted-array
title: Search in Rotated Sorted Array
slug: /dsa/problems/search-in-rotated-sorted-array
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - binary-search
---

# Search in Rotated Sorted Array

## Problem

Given a rotated sorted array of distinct integers, return the index of target, or -1 if not found. Must run in O(log n).

## Approach

> **U:** Array rotated at unknown pivot; all distinct; return index or -1; must be O(log n) — don't sort first.
> **M:** "Rotated array: one half always sorted" → Binary search checking which half is sorted, then whether target falls in it (O(log n))
> **R:** Trace `[4,5,6,7,0,1,2], target=0`: l=0,r=6,m=3(val=7); left sorted(nums[0]=4≤7), 0 not in [4,7]→l=4; m=5(val=1); right sorted(1≤2), 0 not in [1,2]→r=4; m=4(val=0)=target → `4` ✓

**Key insight:** One half is always sorted. Check if target falls in the sorted half.

## Complexity

O(log n) time, O(1) space.

## Solution

```java
public int search(int[] nums, int target) {
    int l = 0, r = nums.length - 1;
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (nums[m] == target) return m;
        if (nums[l] <= nums[m]) {           // left half is sorted
            if (nums[l] <= target && target < nums[m]) r = m - 1;
            else l = m + 1;
        } else {                            // right half is sorted
            if (nums[m] < target && target <= nums[r]) l = m + 1;
            else r = m - 1;
        }
    }
    return -1;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find Minimum in Rotated Sorted Array | Medium | Find min rather than target — different termination condition |
| Search in Rotated Sorted Array II | Medium | Same but with duplicates — `nums[l]==nums[m]` forces l++ |
| Search a 2D Matrix | Medium | 2D rotation of the same binary search principle |
