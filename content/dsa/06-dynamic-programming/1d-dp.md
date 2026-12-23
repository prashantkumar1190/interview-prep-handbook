---
id: dsa-dynamic-programming-1d-dp
title: 1D Dynamic Programming
slug: /dsa/dynamic-programming/1d-dp
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# 1D Dynamic Programming

## What It Is

Dynamic programming solves problems by breaking them into overlapping subproblems and caching results to avoid recomputation.

**Two approaches:**
- **Top-down (memoization):** recursive with a cache
- **Bottom-up (tabulation):** iterative, build from base cases up

---

## The DP Thinking Framework

Before coding, answer three questions:

1. **What is `dp[i]`?** Define the state clearly (e.g., "max sum subarray ending at index i")
2. **What is the transition?** How does `dp[i]` relate to smaller subproblems?
3. **What are the base cases?** What can you answer without recursion?

---

## Fibonacci — The Pattern Prototype

```java
// Memoization (top-down)
int fib(int n, Map<Integer, Integer> memo) {
    if (n <= 1) return n;
    if (memo.containsKey(n)) return memo.get(n);
    int result = fib(n - 1, memo) + fib(n - 2, memo);
    memo.put(n, result);
    return result;
}

// Tabulation (bottom-up)
int fib(int n) {
    if (n <= 1) return n;
    int[] dp = new int[n + 1];
    dp[1] = 1;
    for (int i = 2; i <= n; i++) {
        dp[i] = dp[i - 1] + dp[i - 2];
    }
    return dp[n];
}

// Space optimized (rolling variables)
int fib(int n) {
    int a = 0, b = 1;
    for (int i = 0; i < n; i++) {
        int temp = a + b;
        a = b;
        b = temp;
    }
    return a;
}
```

---

## Climbing Stairs

```java
int climbStairs(int n) {
    if (n <= 2) return n;
    int a = 1, b = 2;
    for (int i = 3; i <= n; i++) {
        int temp = a + b;
        a = b;
        b = temp;
    }
    return b;
}
// dp[i] = ways to reach step i = dp[i-1] + dp[i-2]
```

---

## House Robber

```java
int rob(int[] nums) {
    if (nums.length == 0) return 0;
    if (nums.length == 1) return nums[0];

    int prev2 = 0, prev1 = 0;

    for (int n : nums) {
        int curr = Math.max(prev1, prev2 + n);
        prev2 = prev1;
        prev1 = curr;
    }

    return prev1;
}
// dp[i] = max rob up to house i
// transition: rob house i (dp[i-2] + nums[i]) or skip (dp[i-1])
```

### House Robber II (Circular)

```java
int robCircular(int[] nums) {
    if (nums.length == 1) return nums[0];
    return Math.max(
        robRange(nums, 0, nums.length - 2),
        robRange(nums, 1, nums.length - 1)
    );
}

// Either rob [0..n-2] or [1..n-1] — can't rob both first and last
int robRange(int[] nums, int start, int end) {
    int prev2 = 0, prev1 = 0;
    for (int i = start; i <= end; i++) {
        int temp = Math.max(prev1, prev2 + nums[i]);
        prev2 = prev1;
        prev1 = temp;
    }
    return prev1;
}
```

---

## Longest Palindromic Substring

```java
// Expand around center — O(n²) time, O(1) space
String longestPalindrome(String s) {
    int start = 0, maxLen = 1;

    for (int i = 0; i < s.length(); i++) {
        // Odd length
        int l = i, r = i;
        while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
            if (r - l + 1 > maxLen) { start = l; maxLen = r - l + 1; }
            l--; r++;
        }

        // Even length
        l = i; r = i + 1;
        while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
            if (r - l + 1 > maxLen) { start = l; maxLen = r - l + 1; }
            l--; r++;
        }
    }

    return s.substring(start, start + maxLen);
}
```

---

## Palindromic Substrings (Count)

```java
int countSubstrings(String s) {
    int count = 0;

    for (int i = 0; i < s.length(); i++) {
        // Odd
        int l = i, r = i;
        while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
            count++;
            l--; r++;
        }

        // Even
        l = i; r = i + 1;
        while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
            count++;
            l--; r++;
        }
    }

    return count;
}
```

---

## Decode Ways

```java
int numDecodings(String s) {
    int n = s.length();
    // dp[i] = ways to decode s[0:i]
    int[] dp = new int[n + 1];
    dp[0] = 1;  // empty string = 1 way
    dp[1] = s.charAt(0) == '0' ? 0 : 1;

    for (int i = 2; i <= n; i++) {
        // Single digit
        if (s.charAt(i - 1) != '0') {
            dp[i] += dp[i - 1];
        }

        // Two digits
        int two = Integer.parseInt(s.substring(i - 2, i));
        if (two >= 10 && two <= 26) {
            dp[i] += dp[i - 2];
        }
    }

    return dp[n];
}
```

---

## Coin Change

```java
int coinChange(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, amount + 1);  // sentinel: amount+1 > any valid answer
    dp[0] = 0;  // 0 coins to make 0

    for (int a = 1; a <= amount; a++) {
        for (int c : coins) {
            if (c <= a) {
                dp[a] = Math.min(dp[a], 1 + dp[a - c]);
            }
        }
    }

    return dp[amount] > amount ? -1 : dp[amount];
}
// dp[i] = min coins to make amount i
```

---

## Word Break

```java
boolean wordBreak(String s, List<String> wordDict) {
    Set<String> wordSet = new HashSet<>(wordDict);
    int n = s.length();
    boolean[] dp = new boolean[n + 1];
    dp[0] = true;  // empty string

    for (int i = 1; i <= n; i++) {
        for (int j = 0; j < i; j++) {
            if (dp[j] && wordSet.contains(s.substring(j, i))) {
                dp[i] = true;
                break;
            }
        }
    }

    return dp[n];
}
// dp[i] = can s[0:i] be segmented
```

---

## Practice Problems

| Problem | State definition | Transition |
|---------|-----------------|------------|
| Climbing Stairs | dp[i] = ways to reach i | dp[i-1] + dp[i-2] |
| House Robber | dp[i] = max rob up to i | max(skip, rob+dp[i-2]) |
| Longest Palindromic Substring | Expand around center | — |
| Coin Change | dp[i] = min coins for i | min(dp[i-c]+1) for each coin |
| Word Break | dp[i] = can segment s[:i] | any dp[j] and s[j:i] in dict |
| Decode Ways | dp[i] = ways to decode s[:i] | +dp[i-1] or +dp[i-2] |
| Min Cost Climbing Stairs | dp[i] = min cost to step i | min(dp[i-1]+c[i-1], dp[i-2]+c[i-2]) |
