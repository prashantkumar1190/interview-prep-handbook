---
id: partition-equal-subset-sum
title: Partition Equal Subset Sum
slug: /dsa/problems/partition-equal-subset-sum
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Partition Equal Subset Sum

## Problem

Given a non-empty array of positive integers, determine if it can be partitioned into two subsets such that both subsets have equal sum. Each element is used exactly once.

## Approach

> **U:** Non-empty array of positive integers; can it be split into two subsets with equal sum? Each element used exactly once; odd total → false immediately.
> **M:** "Subset sum to half total (0/1 knapsack)" → dp[j] = can we reach sum j; reverse traverse to avoid reusing elements
> **R:** `[1,5,11,5]`: total=22, target=11; after 1: dp[1]=T; after 5: dp[5,6]=T; after 11: dp[11]=T → `true` ✓ · Edge: odd total→false; `[1,2,3,5]`→false ✓

**0/1 Knapsack:** Can we select a subset summing to `total/2`?

## Solution

```java
public boolean canPartition(int[] nums) {
    int sum = 0;
    for (int n : nums) sum += n;
    if (sum % 2 != 0) return false;
    int target = sum / 2;
    boolean[] dp = new boolean[target + 1];
    dp[0] = true;
    for (int num : nums)
        for (int j = target; j >= num; j--)  // traverse backwards to avoid reusing
            dp[j] = dp[j] || dp[j - num];
    return dp[target];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Target Sum | Medium | Count ways to assign +/- to reach target — DP or DFS |
| Last Stone Weight II | Medium | Same 0/1 knapsack reframe — minimize |difference| of two groups |
| Coin Change | Medium | Unbounded knapsack — forward traverse, unlimited reuse |
| Subset Sum Problem | Medium | Boolean knapsack — generalized version of this |
| Partition to K Equal Subset Sums | Medium | Generalized to k equal parts — backtracking with DP |
