---
id: counting-bits
title: Counting Bits
slug: /dsa/problems/counting-bits
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - bit-manipulation
---

# Counting Bits

## Problem

Given an integer n, return an array ans of length n + 1 such that for each i (0 ≤ i ≤ n), ans[i] is the number of 1's in the binary representation of i.

## Approach

> **U:** Return array of length n+1 where ans[i] = number of 1-bits in i; 0 ≤ n ≤ 10^5; O(n) time and space required.
> **M:** "DP with bit pattern" → dp[i] = dp[i>>1] + (i&1): right-shift drops last bit (already computed), plus whether dropped bit was 1
> **R:** n=5: dp[0]=0, dp[1]=0+1=1, dp[2]=dp[1]+0=1, dp[3]=dp[1]+1=2, dp[4]=dp[2]+0=1, dp[5]=dp[2]+1=2 → `[0,1,1,2,1,2]` ✓ · Edge: n=0→[0] ✓

**DP with bit trick.** `dp[i] = dp[i >> 1] + (i & 1)`.

## Solution

```java
public int[] countBits(int n) {
    int[] dp = new int[n + 1];
    for (int i = 1; i <= n; i++) dp[i] = dp[i >> 1] + (i & 1);
    return dp;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of 1 Bits | Easy | Same count for a single number — Kernighan O(k) |
| Binary Watch | Easy | Generate times where hours + minutes have ≤ n bits set |
| Sum of Two Integers | Medium | Bit manipulation without arithmetic — XOR + carry |
| Reverse Bits | Easy | Reverse bit order, not count — shift loop 32 times |
