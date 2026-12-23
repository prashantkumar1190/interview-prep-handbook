---
id: dsa-dynamic-programming-knapsack
title: Knapsack DP
slug: /dsa/dynamic-programming/knapsack
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Knapsack DP

## What It Is

Knapsack problems ask: given items with weights/values and a capacity constraint, what's the optimal selection?

**Three variants:**

1. **0/1 Knapsack:** each item used 0 or 1 times
2. **Unbounded Knapsack:** each item used any number of times
3. **Subset Sum:** special case — can you hit an exact target?

---

## 0/1 Knapsack

```java
int knapsack01(int[] weights, int[] values, int capacity) {
    int n = weights.length;
    // dp[i][w] = max value using first i items with capacity w
    int[][] dp = new int[n + 1][capacity + 1];

    for (int i = 1; i <= n; i++) {
        for (int w = 0; w <= capacity; w++) {
            // Don't take item i
            dp[i][w] = dp[i-1][w];
            // Take item i (if it fits)
            if (weights[i-1] <= w) {
                dp[i][w] = Math.max(dp[i][w], values[i-1] + dp[i-1][w - weights[i-1]]);
            }
        }
    }

    return dp[n][capacity];
}

// Space optimized — traverse capacity in reverse to avoid using item twice
int knapsack01Optimized(int[] weights, int[] values, int capacity) {
    int[] dp = new int[capacity + 1];

    for (int i = 0; i < weights.length; i++) {
        for (int w = capacity; w >= weights[i]; w--) {   // REVERSE
            dp[w] = Math.max(dp[w], values[i] + dp[w - weights[i]]);
        }
    }

    return dp[capacity];
}
```

**Why traverse in reverse for 0/1?** Each item can only be used once. Traversing right-to-left ensures `dp[w - weight[i]]` refers to the state before including item i (a previous row in the 2D version).

---

## Unbounded Knapsack (Coin Change / Combination Sum)

```java
// Coin change — minimum coins
int coinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, Integer.MAX_VALUE);
    dp[0] = 0;

    for (int a = 1; a <= amount; a++) {
        for (int c : coins) {
            if (c <= a && dp[a - c] != Integer.MAX_VALUE) {
                dp[a] = Math.min(dp[a], 1 + dp[a - c]);
            }
        }
    }

    return dp[amount] == Integer.MAX_VALUE ? -1 : dp[amount];
}

// Coin change II — number of combinations
int change(int amount, int[] coins) {
    int[] dp = new int[amount + 1];
    dp[0] = 1;

    for (int c : coins) {
        for (int a = c; a <= amount; a++) {   // FORWARD (unbounded)
            dp[a] += dp[a - c];
        }
    }

    return dp[amount];
}
```

**Why traverse forward for unbounded?** We want to allow using the same coin multiple times. Traversing left-to-right means `dp[a - c]` already includes the current coin.

**Key pattern difference:**
- 0/1 knapsack: outer loop = items, inner = capacity in **reverse**
- Unbounded: outer loop = items, inner = capacity **forward**

---

## Subset Sum

```java
boolean canPartition(int[] nums) {
    int total = Arrays.stream(nums).sum();
    if (total % 2 != 0) return false;
    int target = total / 2;

    boolean[] dp = new boolean[target + 1];
    dp[0] = true;

    for (int n : nums) {
        for (int t = target; t >= n; t--) {   // reverse for 0/1
            dp[t] = dp[t] || dp[t - n];
        }
    }

    return dp[target];
}
```

---

## Target Sum

Assign +/- to each number, count ways to reach target:

```java
int findTargetSumWays(int[] nums, int target) {
    Map<Integer, Integer> dp = new HashMap<>();  // {running_sum: count}
    dp.put(0, 1);

    for (int n : nums) {
        Map<Integer, Integer> nextDp = new HashMap<>();
        for (Map.Entry<Integer, Integer> entry : dp.entrySet()) {
            int s = entry.getKey(), count = entry.getValue();
            nextDp.merge(s + n, count, Integer::sum);
            nextDp.merge(s - n, count, Integer::sum);
        }
        dp = nextDp;
    }

    return dp.getOrDefault(target, 0);
}
```

---

## Last Stone Weight II

Reduce to: partition array into two groups with minimum absolute difference.

```java
int lastStoneWeightII(int[] stones) {
    int total = Arrays.stream(stones).sum();
    int target = total / 2;

    // Set of achievable sums up to target
    Set<Integer> dp = new HashSet<>();
    dp.add(0);

    for (int s : stones) {
        Set<Integer> next = new HashSet<>();
        for (int sum : dp) {
            int taken = sum + s;
            next.add(sum);              // skip
            if (taken <= target) next.add(taken);  // take
        }
        dp = next;
    }

    int best = Collections.max(dp);
    return total - 2 * best;
}
```

---

## Knapsack Variants Summary

| Variant | Loop direction | Each item used |
|---------|---------------|----------------|
| 0/1 Knapsack | Reverse capacity | Once |
| Unbounded (Combinations) | Forward capacity | Many times |
| Unbounded (Permutations) | Outer = capacity, inner = items | Many times |

**Combinations vs Permutations:**
- `change(amount, coins)`: outer = coins → each coin considered once → no duplicates → combinations
- Outer = amount, inner = coins → `[1,2]` and `[2,1]` counted separately → permutations (combination sum IV)

```java
int combinationSumIV(int[] nums, int target) {   // permutations
    int[] dp = new int[target + 1];
    dp[0] = 1;

    for (int t = 1; t <= target; t++)   // outer = target
        for (int n : nums)              // inner = nums
            if (n <= t) dp[t] += dp[t - n];

    return dp[target];
}
```

---

## Practice Problems

| Problem | Variant | Complexity |
|---------|---------|------------|
| Partition Equal Subset Sum | 0/1, subset sum | O(n·target) |
| Target Sum | 0/1 with +/- | O(n·sum) |
| Last Stone Weight II | 0/1, min partition diff | O(n·sum) |
| Coin Change | Unbounded, min | O(n·amount) |
| Coin Change II | Unbounded, count combos | O(n·amount) |
| Combination Sum IV | Unbounded, count perms | O(n·target) |
