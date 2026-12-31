---
id: burst-balloons
title: Burst Balloons
slug: /dsa/problems/burst-balloons
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - 2d-dp
---

# Burst Balloons

## Problem

You are given n balloons with values nums. If you burst balloon i, you earn nums[i-1] * nums[i] * nums[i+1] coins (using 1 as boundaries beyond the ends). Burst all balloons to maximize total coins.

## Approach

> **U:** Array of balloon values; burst all; coins = nums[left-1]*nums[i]*nums[right+1]; boundaries are virtual 1s; return max total coins.
> **M:** "Interval DP — think last-to-burst in a range" → dp[l][r] = max coins from bursting all in [l..r], where k is the last balloon popped
> **R:** `[3,1,5,8]`: padded [1,3,1,5,8,1]; dp builds up over ranges → `167` ✓ · Edge: `[1]`→1 (1*1*1) ✓

**Reverse thinking:** instead of "which balloon to pop first," think "which balloon to pop last" in a range. dp with interval DP.

## Solution

```java
public int maxCoins(int[] nums) {
    int n = nums.length;
    int[] arr = new int[n + 2];
    arr[0] = arr[n + 1] = 1;
    for (int i = 0; i < n; i++) arr[i + 1] = nums[i];
    int[][] dp = new int[n + 2][n + 2];
    for (int len = 1; len <= n; len++) {
        for (int left = 1; left <= n - len + 1; left++) {
            int right = left + len - 1;
            for (int k = left; k <= right; k++) {
                dp[left][right] = Math.max(dp[left][right],
                    arr[left-1] * arr[k] * arr[right+1] + dp[left][k-1] + dp[k+1][right]);
            }
        }
    }
    return dp[1][n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Remove Boxes | Hard | Merge same-colored groups before removing — harder variant |
| Strange Printer | Hard | Min operations to print a string — interval DP |
| Minimum Cost to Merge Stones | Hard | Merge k stones per step — interval DP with constraint |
| Stone Game | Medium | Two-player interval DP — simpler game theory |
