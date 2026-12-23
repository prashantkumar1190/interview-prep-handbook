---
id: dsa-dynamic-programming-interval-dp
title: Interval DP
slug: /dsa/dynamic-programming/interval-dp
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Interval DP

## What It Is

Interval DP solves problems on contiguous subarrays by defining `dp[i][j]` as the answer for the interval `[i, j]`. Subproblems are smaller intervals; you build from length 1 up to length n.

**Recognition signals:**
- "Burst balloons between indices"
- "Merge boxes/stones"
- "Minimum cost to cut/split a range"
- "Score of parenthesization"

---

## The Interval DP Pattern

```java
int n = arr.length;
int[][] dp = new int[n][n];

// Fill by increasing interval length
for (int len = 2; len <= n; len++) {          // length of interval
    for (int i = 0; i + len - 1 < n; i++) {  // start of interval
        int j = i + len - 1;                  // end of interval
        dp[i][j] = Integer.MAX_VALUE;         // or Integer.MIN_VALUE depending on problem

        for (int k = i; k < j; k++) {         // split point
            dp[i][j] = Math.min(dp[i][j], dp[i][k] + dp[k + 1][j] + cost(i, k, j));
        }
    }
}
```

---

## Burst Balloons

The key transformation: think about which balloon you pop **last** (not first) in the interval `[i, j]`.

```java
int maxCoins(int[] nums) {
    int m = nums.length;
    int[] arr = new int[m + 2];
    arr[0] = 1;
    arr[m + 1] = 1;
    for (int i = 0; i < m; i++) arr[i + 1] = nums[i];
    int n = arr.length;

    // dp[i][j] = max coins from bursting all balloons between i and j (exclusive)
    int[][] dp = new int[n][n];

    for (int len = 2; len < n; len++) {
        for (int left = 0; left + len < n; left++) {
            int right = left + len;

            for (int k = left + 1; k < right; k++) {
                // k is the last balloon to burst in (left, right)
                int coins = arr[left] * arr[k] * arr[right];
                dp[left][right] = Math.max(dp[left][right],
                                           dp[left][k] + coins + dp[k][right]);
            }
        }
    }

    return dp[0][n - 1];
}
```

**Why "last balloon"?** If we think about which one we pop first, the boundaries change as other balloons disappear. Thinking about the **last** balloon to pop in an interval means its neighbors are always the fixed boundaries `nums[left]` and `nums[right]`.

---

## Minimum Cost to Merge Stones

```java
int mergeStones(int[] stones, int k) {
    int n = stones.length;
    if ((n - 1) % (k - 1) != 0) return -1;

    int[] prefix = new int[n + 1];
    for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + stones[i];

    // dp[i][j] = min cost to merge stones[i..j] into as few piles as possible
    int[][] dp = new int[n][n];

    for (int len = k; len <= n; len++) {
        for (int i = 0; i + len - 1 < n; i++) {
            int j = i + len - 1;
            dp[i][j] = Integer.MAX_VALUE;

            for (int mid = i; mid < j; mid += k - 1) {
                if (dp[i][mid] != Integer.MAX_VALUE && dp[mid + 1][j] != Integer.MAX_VALUE) {
                    dp[i][j] = Math.min(dp[i][j], dp[i][mid] + dp[mid + 1][j]);
                }
            }

            // If this segment can merge into 1 pile, add the cost
            if ((len - 1) % (k - 1) == 0) {
                dp[i][j] += prefix[j + 1] - prefix[i];
            }
        }
    }

    return dp[0][n - 1];
}
```

---

## Palindrome Partition (Minimum Cuts)

```java
int minCut(String s) {
    int n = s.length();

    // Precompute palindrome check
    boolean[][] isPal = new boolean[n][n];
    for (int i = n - 1; i >= 0; i--) {
        for (int j = i; j < n; j++) {
            isPal[i][j] = (s.charAt(i) == s.charAt(j)) && (j - i <= 2 || isPal[i + 1][j - 1]);
        }
    }

    // dp[i] = min cuts for s[0..i]
    int[] dp = new int[n];
    for (int i = 0; i < n; i++) dp[i] = i;  // worst case: cut after every char

    for (int i = 1; i < n; i++) {
        if (isPal[0][i]) {
            dp[i] = 0;
            continue;
        }

        for (int j = 1; j <= i; j++) {
            if (isPal[j][i]) {
                dp[i] = Math.min(dp[i], dp[j - 1] + 1);
            }
        }
    }

    return dp[n - 1];
}
```

---

## When to Recognize Interval DP

| Clue | Problem |
|------|---------|
| "Burst/remove elements, score depends on neighbors" | Burst Balloons |
| "Merge adjacent elements K at a time" | Stone Merging |
| "Minimum cost to split/cut a range" | Matrix Chain Multiplication |
| "Optimal parenthesization" | Matrix Chain |
| "Minimum cuts for palindrome partition" | Palindrome Partition |

**Key insight:** interval DP works when the optimal solution for `[i, j]` can be computed from solutions of strict sub-intervals `[i, k]` and `[k+1, j]`, plus a cost for combining.

---

## Practice Problems

| Problem | Key insight | Complexity |
|---------|-------------|------------|
| Burst Balloons | Think about last burst | O(n³) |
| Minimum Cost Merge Stones | Prefix sum + interval | O(n³/k) |
| Palindrome Partition II | 1D DP + palindrome precompute | O(n²) |
| Strange Printer | Each segment printed same char | O(n³) |
| Remove Boxes | 3D DP extension | O(n⁴) |
