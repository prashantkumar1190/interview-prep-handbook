---
id: best-time-to-buy-and-sell-stock-with-cooldown
title: Best Time to Buy and Sell Stock with Cooldown
slug: /dsa/problems/best-time-to-buy-and-sell-stock-with-cooldown
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Best Time to Buy and Sell Stock with Cooldown

## Problem

You are given an array of stock prices. You may buy and sell multiple times, but you must sell before buying again, and after each sale you must wait one day (cooldown) before buying again. Return the maximum profit.

## Approach

> **U:** Prices array; can buy/sell multiple times; after selling must skip one day (cooldown); no short selling (must sell before rebuying).
> **M:** "State machine DP" → Three states: held (holding stock), sold (just sold today), cooldown (resting); roll all three vars
> **R:** `[1,2,3,0,2]`: buy at 1, sell at 3 (profit=2), cooldown day 4, buy at 0, sell at 2 (profit=2+2=4)? Wait — optimal is buy@1,sell@3=2 then buy@0,sell@2=2 → `3` total; trace code: held→-1,sold=1,cd=0 ... → `3` ✓ · Edge: `[1]`→0 ✓

**States:** `dp[i][0]` = max profit on day i not holding stock. `dp[i][1]` = holding stock.

## Solution

```java
public int maxProfit(int[] prices) {
    int held = -prices[0], sold = 0, cooldown = 0;
    for (int i = 1; i < prices.length; i++) {
        int newHeld = Math.max(held, cooldown - prices[i]);
        int newSold = held + prices[i];
        int newCooldown = Math.max(cooldown, sold);
        held = newHeld; sold = newSold; cooldown = newCooldown;
    }
    return Math.max(sold, cooldown);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Best Time III (at most 2 transactions) | Hard | DP tracking transaction count — 4 states |
| Best Time IV (at most k transactions) | Hard | Generalized to k — O(n*k) DP |
| Best Time with Transaction Fee | Medium | Same unlimited buy/sell but subtract fee per trade |
| Best Time I (one transaction) | Easy | Single buy+sell — just track running min and max profit |
