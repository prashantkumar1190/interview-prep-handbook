---
id: coin-change
title: Coin Change
slug: /dsa/problems/coin-change
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Coin Change

## Problem

`coins` lists coin values, and each value can be used as many times as you like. Return the smallest number of coins whose values add up to exactly `amount`, or `-1` if no combination does.

## Examples

**Example 1**

```input
coins = [1,5,11], amount = 11
```

```output
1
```

Explanation: 11 itself is one coin

**Example 2**

```input
coins = [2], amount = 3
```

```output
-1
```

## Constraints

- 1 ≤ coins.length ≤ 12
- 1 ≤ coins[i] ≤ 2³¹ − 1
- 0 ≤ amount ≤ 10⁴

## Hints

1. Think bottom-up: build dp[0..amount] where dp[i] = fewest coins for amount i.
2. Initialize dp[0]=0, all others to amount+1 (infinity).
3. For each amount i, try every coin c: dp[i] = min(dp[i], dp[i-c]+1) if i >= c.

## Approach

> **U:** Unlimited supply of each coin; return min number of coins to make amount; return -1 if impossible; coins are positive integers.
> **M:** "Min cost to reach a target (unbounded knapsack)" → DP: dp[i] = min coins for amount i; init to amount+1 as sentinel for "impossible"
> **R:** `coins=[1,5,11], amount=15`: dp[5]=1, dp[10]=2, dp[11]=1, dp[15]=min(dp[14]+1,dp[10]+1,dp[4]+1)=3 → `3` ✓ · Edge: amount=0→0 ✓

**`dp[amount]` = min coins to make amount.** Try each coin.

## Complexity

- Time: O(amount × coins)
- Space: O(amount)

## Solution

```java
public int coinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, amount + 1);
    dp[0] = 0;
    for (int i = 1; i <= amount; i++)
        for (int coin : coins)
            if (coin <= i) dp[i] = Math.min(dp[i], dp[i - coin] + 1);
    return dp[amount] > amount ? -1 : dp[amount];
}
```

## Starter code

```java starter
import java.util.*;

class Solution {
    public int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);
        dp[0] = 0;
        // Build up dp

        return dp[amount] > amount ? -1 : dp[amount];
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.coinChange(new int[]{1,5,11}, 11)); // 1
        System.out.println(s.coinChange(new int[]{2}, 3));        // -1
    }
}
```

## Follow-ups

- What if you need the number of ways (not min coins)? (LC 518 — Coin Change II)
- Why does greedy fail here?

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Coin Change II | Medium | Count combinations instead of minimizing coin count |
| Perfect Squares | Medium | Min squares summing to n — same DP, coins are perfect squares |
| Minimum Cost For Tickets | Medium | Three denomination options with different coverage spans |
| Jump Game II | Medium | Min jumps variant — greedy BFS O(n) |
| Partition to K Equal Subset Sums | Medium | Knapsack with fixed target per subset |
