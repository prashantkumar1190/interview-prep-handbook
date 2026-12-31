---
id: min-cost-climbing-stairs
title: Min Cost Climbing Stairs
slug: /dsa/problems/min-cost-climbing-stairs
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - 1d-dp
---

# Min Cost Climbing Stairs

## Problem

Array of step costs; pay cost[i] to leave step i. Can start from index 0 or 1 and climb 1 or 2 steps. Return minimum total cost to reach beyond the last step.

## Approach

> **U:** Array of step costs; can start from index 0 or 1; can climb 1 or 2 steps; return min cost to reach the top (beyond last index).
> **M:** "Min cost over subproblems" → DP in-place: cost[i] += min(cost[i-1], cost[i-2])
> **R:** `[10,15,20]`: cost[2]+=min(10,15)=30; return min(cost[1],cost[2])=min(15,30)=`15` ✓ · Edge: `[1,100]`→1 ✓

## Solution

```java
public int minCostClimbingStairs(int[] cost) {
    int n = cost.length;
    for (int i = 2; i < n; i++) cost[i] += Math.min(cost[i-1], cost[i-2]);
    return Math.min(cost[n-1], cost[n-2]);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Climbing Stairs | Easy | Count ways instead of minimizing cost |
| House Robber | Medium | Skip adjacent; same two-var rolling pattern |
| Minimum Path Sum | Medium | 2D grid extension of same greedy DP |
| Delete and Earn | Medium | Reduce to house robber after grouping by value |
| Minimum Cost For Tickets | Medium | DP with 1/7/30-day options |
