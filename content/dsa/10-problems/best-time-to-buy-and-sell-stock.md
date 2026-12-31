---
id: best-time-to-buy-and-sell-stock
title: Best Time to Buy and Sell Stock
slug: /dsa/problems/best-time-to-buy-and-sell-stock
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - sliding-window
---

# Best Time to Buy and Sell Stock

## Problem

`prices[i]` is the price of one share on day `i`. You may buy one share on some day and sell it on a strictly later day, once. Return the largest profit you can make, or 0 if every possible trade loses money or breaks even.

## Examples

**Example 1**

```input
prices = [7,1,5,3,6,4]
```

```output
5
```

Explanation: Buy on day 2 (price=1), sell on day 5 (price=6)

**Example 2**

```input
prices = [7,6,4,3,1]
```

```output
0
```

Explanation: No profit possible

## Constraints

- 1 ≤ prices.length ≤ 10⁵
- 0 ≤ prices[i] ≤ 10⁴

## Hints

1. You can only buy once and sell once, buy before sell.
2. Track the minimum price seen so far as you scan left to right.
3. At each index: profit = prices[i] - minSoFar. Update max profit if larger.

## Approach

> **U:** Can only buy once then sell once; must buy before sell; no short-selling; return max profit (0 if no profit possible).
> **M:** "One-pass minimum tracking" → Track running min as buy point; compute profit at each step (O(n) O(1))
> **R:** Trace `[7,1,5,3,6,4]`: minPrice=7; p=1 minPrice=1; p=5 profit=4; p=6 profit=5; p=4 → `5` ✓ · Edge: `[7,6,4,3,1]` → profit never improves → `0` ✓

Track minimum price seen so far as the "buy" point; compute profit at each step.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public int maxProfit(int[] prices) {
    int minPrice = Integer.MAX_VALUE, maxProfit = 0;
    for (int p : prices) {
        minPrice = Math.min(minPrice, p);
        maxProfit = Math.max(maxProfit, p - minPrice);
    }
    return maxProfit;
}
```

## Starter code

```java starter
class Solution {
    public int maxProfit(int[] prices) {

        return 0;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.maxProfit(new int[]{7,1,5,3,6,4})); // 5
        System.out.println(s.maxProfit(new int[]{7,6,4,3,1}));   // 0
    }
}
```

## Follow-ups

- What if you can buy/sell unlimited times? (LC 122)
- What if you can hold at most k transactions? (LC 188)
- What about a cooldown period after selling? (LC 309)

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Best Time to Buy and Sell Stock II | Easy | Unlimited transactions — sum all positive consecutive differences |
| Best Time to Buy and Sell Stock with Cooldown | Medium | DP with cooldown state; can't buy day after selling |
| Best Time to Buy and Sell Stock with Transaction Fee | Medium | DP accounting for per-transaction fee |
| Maximum Subarray | Medium | Kadane's; same intuition as tracking minimum buy price |
| Maximum Profit in Job Scheduling | Hard | Interval scheduling + DP for non-overlapping jobs |
