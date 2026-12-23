---
id: dsa-dynamic-programming-state-machine-dp
title: State Machine DP
slug: /dsa/dynamic-programming/state-machine-dp
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# State Machine DP

## What It Is

State machine DP models a problem as a finite set of states with transitions between them. `dp[i][state]` = best outcome at index i in a given state.

**Recognition:** problems where you're in one of a few distinct modes (holding/not holding, buying/selling, restricted/free) and decisions depend on current mode.

---

## Best Time to Buy and Sell Stock

A family of problems with increasing constraints — each adds a state.

### I: One transaction allowed

```java
int maxProfit1(int[] prices) {
    int minPrice = Integer.MAX_VALUE;
    int maxProfit = 0;

    for (int p : prices) {
        minPrice = Math.min(minPrice, p);
        maxProfit = Math.max(maxProfit, p - minPrice);
    }

    return maxProfit;
}
```

### II: Unlimited transactions

```java
int maxProfit2(int[] prices) {
    int profit = 0;
    for (int i = 1; i < prices.length; i++) {
        if (prices[i] > prices[i - 1]) {
            profit += prices[i] - prices[i - 1];
        }
    }
    return profit;
}
```

### III: At most 2 transactions

```java
int maxProfit3(int[] prices) {
    // State: (after 1st buy, after 1st sell, after 2nd buy, after 2nd sell)
    int buy1 = Integer.MIN_VALUE / 2, buy2 = Integer.MIN_VALUE / 2;
    int sell1 = 0, sell2 = 0;

    for (int p : prices) {
        buy1  = Math.max(buy1,  -p);
        sell1 = Math.max(sell1, buy1 + p);
        buy2  = Math.max(buy2,  sell1 - p);
        sell2 = Math.max(sell2, buy2 + p);
    }

    return sell2;
}
```

### IV: At most k transactions

```java
int maxProfit4(int k, int[] prices) {
    int n = prices.length;
    if (k >= n / 2) {   // unlimited effectively
        int profit = 0;
        for (int i = 1; i < n; i++) {
            profit += Math.max(0, prices[i] - prices[i - 1]);
        }
        return profit;
    }

    int[] buy  = new int[k + 1];
    int[] sell = new int[k + 1];
    Arrays.fill(buy, Integer.MIN_VALUE / 2);

    for (int p : prices) {
        for (int t = 1; t <= k; t++) {
            buy[t]  = Math.max(buy[t],  sell[t - 1] - p);
            sell[t] = Math.max(sell[t], buy[t] + p);
        }
    }

    return sell[k];
}
```

### With Cooldown

After selling, must wait one day before buying:

```java
int maxProfitCooldown(int[] prices) {
    // States: holding, sold (cooldown), resting
    int held    = Integer.MIN_VALUE / 2;  // holding a stock
    int sold    = 0;                       // just sold (entering cooldown)
    int resting = 0;                       // no stock, not in cooldown

    for (int p : prices) {
        int prevHeld = held, prevSold = sold, prevResting = resting;

        held    = Math.max(prevHeld, prevResting - p);   // buy from resting state
        sold    = prevHeld + p;                           // sell what we held
        resting = Math.max(prevResting, prevSold);        // rest from either rest or cooldown
    }

    return Math.max(sold, resting);
}
```

### With Transaction Fee

```java
int maxProfitFee(int[] prices, int fee) {
    int held    = Integer.MIN_VALUE / 2;
    int resting = 0;

    for (int p : prices) {
        int prevHeld = held, prevResting = resting;
        held    = Math.max(prevHeld, prevResting - p);
        resting = Math.max(prevResting, prevHeld + p - fee);
    }

    return resting;
}
```

---

## State Machine Framework

For stock problems, draw the state machine first:

```
Stock with cooldown:

   +---buy---→  HELD  ---sell---→  SOLD (cooldown)
   |                                    |
RESTING  ←────────────────────── wait ──┘
   ↑
   └────── rest ──────────────── RESTING
```

Then: `dp[state] = max(stay in state, transition from other state)`

---

## Regex Matching (State Machine DP)

```java
boolean isMatch(String s, String p) {
    int m = s.length(), n = p.length();
    // dp[i][j] = does s.substring(0, i) match p.substring(0, j)
    boolean[][] dp = new boolean[m + 1][n + 1];
    dp[0][0] = true;

    // Handle patterns like a*, a*b*, a*b*c* at start
    for (int j = 2; j <= n; j++) {
        if (p.charAt(j - 1) == '*') {
            dp[0][j] = dp[0][j - 2];
        }
    }

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (p.charAt(j - 1) == '*') {
                // '*' matches 0 times: use dp[i][j-2]
                dp[i][j] = dp[i][j - 2];
                // '*' matches 1+ times: prev char must match s.charAt(i-1)
                if (p.charAt(j - 2) == '.' || p.charAt(j - 2) == s.charAt(i - 1)) {
                    dp[i][j] = dp[i][j] || dp[i - 1][j];
                }
            } else if (p.charAt(j - 1) == '.' || p.charAt(j - 1) == s.charAt(i - 1)) {
                dp[i][j] = dp[i - 1][j - 1];
            }
        }
    }

    return dp[m][n];
}
```

---

## Practice Problems

| Problem | States | Complexity |
|---------|--------|------------|
| Buy/Sell Stock I | - | O(n) |
| Buy/Sell Stock II | - | O(n) |
| Buy/Sell Stock III | 4 states | O(n) |
| Buy/Sell Stock IV | 2k states | O(nk) |
| Buy/Sell with Cooldown | 3 states | O(n) |
| Buy/Sell with Fee | 2 states | O(n) |
| Regular Expression Matching | 2D state machine | O(m·n) |
| Wildcard Matching | 2D state machine | O(m·n) |
