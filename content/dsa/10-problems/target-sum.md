---
id: target-sum
title: Target Sum
slug: /dsa/problems/target-sum
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Target Sum

## Problem

You are given an integer array nums and an integer target. For each element, assign a '+' or '−' sign to it. Count the number of different expressions that evaluate to target.

## Approach

> **U:** Array of non-negative integers; assign + or − to each; count distinct ways to reach exactly target; target can be negative or larger than sum.
> **M:** "Count ways to reach a sum (DFS or DP)" → HashMap DP: propagate all reachable sums after each number; or DFS with memo
> **R:** `nums=[1,1,1,1,1], target=3`: need 4 positives and 1 negative → C(5,1)=`5` ✓ · Edge: total sum < |target| → 0 ✓

**`dp[sum]` = number of ways to reach sum.** Translate: assign `+/-` to find ways to reach target.

## Solution

```java
public int findTargetSumWays(int[] nums, int target) {
    Map<Integer, Integer> dp = new HashMap<>();
    dp.put(0, 1);
    for (int num : nums) {
        Map<Integer, Integer> next = new HashMap<>();
        for (Map.Entry<Integer, Integer> e : dp.entrySet()) {
            next.merge(e.getKey() + num, e.getValue(), Integer::sum);
            next.merge(e.getKey() - num, e.getValue(), Integer::sum);
        }
        dp = next;
    }
    return dp.getOrDefault(target, 0);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Partition Equal Subset Sum | Medium | Same 0/1 knapsack reframe — can subset sum to total/2? |
| Last Stone Weight II | Medium | Minimize |S1 - S2| — reduce to subset sum to total/2 |
| Count of Subset Sum | Medium | Count subsets summing to exactly k — 0/1 knapsack |
| Combination Sum | Medium | Backtracking — find all combinations summing to target |
