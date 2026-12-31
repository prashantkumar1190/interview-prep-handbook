---
id: house-robber-ii
title: House Robber II
slug: /dsa/problems/house-robber-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# House Robber II

## Problem

Houses are arranged in a circle (first and last are adjacent). Cannot rob adjacent houses. Return the maximum amount you can rob.

## Approach

> **U:** Array forms a circle (first and last are adjacent); cannot rob adjacent houses; return max profit; at least 1 house.
> **M:** "Circular constraint breaks DP linearity" → Run linear robber twice: on [0..n-2] and [1..n-1]; take max
> **R:** `[2,3,2]`: rob [2,3]→3; rob [3,2]→3 → `3` ✓ · Edge: `[1]`→1 (single-element guard returns nums[0]) ✓

**Two passes:** rob from 0..n-2, then 1..n-1. Take max.

## Solution

```java
public int rob(int[] nums) {
    if (nums.length == 1) return nums[0];
    return Math.max(robRange(nums, 0, nums.length - 2), robRange(nums, 1, nums.length - 1));
}

private int robRange(int[] nums, int start, int end) {
    int prev2 = 0, prev1 = 0;
    for (int i = start; i <= end; i++) { int curr = Math.max(prev1, prev2 + nums[i]); prev2 = prev1; prev1 = curr; }
    return prev1;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| House Robber | Medium | Linear version — no circular constraint |
| Maximum Sum Circular Subarray | Medium | Circular max subarray — take max of normal vs total-min |
| Paint House II | Hard | k colors instead of 3 — O(nk) or O(n) with two-min tracking |
| Jump Game III | Medium | Circular reachability — BFS/DFS |
