---
id: climbing-stairs
title: Climbing Stairs
slug: /dsa/problems/climbing-stairs
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - 1d-dp
---

# Climbing Stairs

## Problem

A staircase has `n` steps, and each move climbs either 1 or 2 of them. Count the different sequences of moves that take you from the bottom to exactly the top step.

## Examples

**Example 1**

```input
n = 2
```

```output
2
```

Explanation: 1+1 or 2

**Example 2**

```input
n = 3
```

```output
3
```

Explanation: 1+1+1, 1+2, 2+1

## Constraints

- 1 ≤ n ≤ 45

## Hints

1. Draw a decision tree — at each step you can climb 1 or 2. You'll see overlapping subproblems.
2. Define dp[i] = number of ways to reach step i. What's the recurrence?
3. dp[i] = dp[i-1] + dp[i-2]. This is just Fibonacci! Base cases: dp[1]=1, dp[2]=2.

## Approach

> **U:** n ≥ 1; can climb 1 or 2 steps at a time; return total distinct ways to reach step n; n can be up to 45.
> **M:** "Max/min over subproblems with simple recurrence" → DP: dp[i] = dp[i-1] + dp[i-2]; roll to O(1) space
> **R:** n=4: dp[1]=1, dp[2]=2, dp[3]=3, dp[4]=5 → `5` ✓ · Edge: n=1→1, n=2→2 ✓

`dp[i]` = ways to reach step i = `dp[i-1] + dp[i-2]`.

## Complexity

- Time: O(n)
- Space: O(1) with two variables

## Solution

```java
public int climbStairs(int n) {
    if (n <= 2) return n;
    int a = 1, b = 2;
    for (int i = 3; i <= n; i++) { int c = a + b; a = b; b = c; }
    return b;
}
```

## Starter code

```java starter
class Solution {
    public int climbStairs(int n) {
        // Fibonacci pattern: dp[i] = dp[i-1] + dp[i-2]

        return 0;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        System.out.println(s.climbStairs(2)); // 2
        System.out.println(s.climbStairs(3)); // 3
    }
}
```

## Follow-ups

- What if you can climb 1, 2, or 3 steps?
- What if each step has a cost — minimize total cost? (LC 746)

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Min Cost Climbing Stairs | Easy | Same recurrence — minimize cost instead of count ways |
| Fibonacci Number | Easy | Same recurrence — no extra setup needed |
| Jump Game | Medium | Can you reach the last index? — greedy max-reach |
| Jump Game II | Medium | Minimum jumps — greedy level-BFS |
| N-th Tribonacci Number | Easy | Recurrence extends to 3 previous values |
