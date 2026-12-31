---
id: coin-change-ii
title: Coin Change II
slug: /dsa/problems/coin-change-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Coin Change II

## Problem

Given an integer array of coin denominations and an integer amount, return the number of combinations (order does not matter) that make up that amount. Each coin may be used unlimited times.

## Approach

> **U:** Unlimited coins; count distinct combinations (not permutations) summing to amount; order doesn't matter; return 0 if impossible.
> **M:** "Count combinations (unbounded knapsack)" → DP: outer loop coins, inner loop amounts forward; dp[j] += dp[j-coin]
> **R:** `coins=[1,2,5], amount=5`: after coin=1: dp[1..5]=1; after coin=2: dp[2]=2,dp[3]=2,dp[4]=3,dp[5]=3; after coin=5: dp[5]=4 → `4` ✓ · Edge: amount=0→1 (empty combination) ✓

**Unbounded knapsack.** `dp[amount]` = number of combinations.

## Solution

```java
public int change(int amount, int[] coins) {
    int[] dp = new int[amount + 1];
    dp[0] = 1;
    for (int coin : coins)
        for (int j = coin; j <= amount; j++)
            dp[j] += dp[j - coin];
    return dp[amount];
}
```

**Key:** Outer loop over coins (not amounts) ensures each combination counted once.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Coin Change I | Medium | Minimum coins — same DP but minimize instead of count |
| Combination Sum IV | Medium | Count permutations (order matters) — swap loop order |
| Perfect Squares | Medium | Min squares summing to n — same DP, coins are perfect squares |
| Partition Equal Subset Sum | Medium | 0/1 knapsack (each coin once) — traverse backwards |
