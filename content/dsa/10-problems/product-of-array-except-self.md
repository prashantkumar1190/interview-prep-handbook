---
id: product-of-array-except-self
title: Product of Array Except Self
slug: /dsa/problems/product-of-array-except-self
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Product of Array Except Self

## Problem

Given an integer array, return an array where `output[i]` equals the product of all elements except `nums[i]`. Solve without using division in O(n) time.

## Approach

> **U:** Array of ints (can be negative, can include zero); output[i] = product of all except nums[i]; no division allowed; O(n) time, O(1) extra space (output array doesn't count).
> **M:** "Prefix + suffix product passes" → Two-pass: left-to-right then right-to-left (O(n), O(1) extra)
> **R:** Trace `[1,2,3,4]`: prefix pass → `[1,1,2,6]`; suffix pass (suffix=1): i=3→6·1=6, i=2→2·4=8, i=1→1·12=12, i=0→1·24=24 → `[24,12,8,6]` ✓ · Edge: `[0,1,2]` → `[2,0,0]` ✓

Two-pass. Left pass: `result[i]` = product of everything to the left. Right pass: multiply by product of everything to the right.

## Complexity

O(n) time, O(1) extra space (output array doesn't count).

## Solution

```java
public int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] result = new int[n];
    Arrays.fill(result, 1);

    int prefix = 1;
    for (int i = 0; i < n; i++) {
        result[i] = prefix;
        prefix *= nums[i];
    }

    int suffix = 1;
    for (int i = n - 1; i >= 0; i--) {
        result[i] *= suffix;
        suffix *= nums[i];
    }
    return result;
}
```

**Example:** `[1,2,3,4]` → prefix pass gives `[1,1,2,6]`, suffix pass gives `[24,12,4,1]`.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Trapping Rain Water | Hard | Same prefix/suffix pass idea applied to max heights |
| Maximum Product Subarray | Medium | DP tracking both max and min (negatives can flip sign) |
| Range Product Queries of Powers | Medium | Prefix products for range queries |
| Running Sum of 1d Array | Easy | Simpler prefix sum (no "except self" twist) |
| Construct Product Matrix | Medium | 2D generalization — prefix/suffix product across a matrix |
