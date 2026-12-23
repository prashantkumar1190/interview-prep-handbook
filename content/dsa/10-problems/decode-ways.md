---
id: decode-ways
title: Decode Ways
slug: /dsa/problems/decode-ways
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Decode Ways

## Problem

String of digits where 'A'→1, 'B'→2, …, 'Z'→26. Return the number of ways to decode the string. '0' cannot stand alone and cannot start a two-digit code outside 10–26.

## Approach

> **U:** String of digits '0'-'9'; '0' can't stand alone or lead a valid two-digit code; return number of decodings; return 0 if none possible.
> **M:** "Count decodings with branching" → DP: dp[i] = ways using last 1 digit + ways using last 2 digits if valid (10–26)
> **R:** `"226"`: dp[1]=1('2'), dp[2]=2('2'+'2' or '22'), dp[3]=3('2'+'2'+'6' or '22'+'6' or '2'+'26') → `3` ✓ · Edge: `"06"`→0 (leading zero invalid) ✓

**`dp[i]` = number of ways to decode `s[0..i-1]`.** Single digit valid if != '0'; two digits valid if 10–26.

## Solution

```java
public int numDecodings(String s) {
    int n = s.length();
    int[] dp = new int[n + 1];
    dp[0] = 1;
    dp[1] = s.charAt(0) != '0' ? 1 : 0;
    for (int i = 2; i <= n; i++) {
        if (s.charAt(i-1) != '0') dp[i] += dp[i-1];
        int twoDigit = Integer.parseInt(s.substring(i-2, i));
        if (twoDigit >= 10 && twoDigit <= 26) dp[i] += dp[i-2];
    }
    return dp[n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Climbing Stairs | Easy | Same recurrence — count ways with two choices per step |
| Decode Ways II | Hard | '*' wildcard adds extra branching — multiply counts |
| Restore IP Addresses | Medium | Backtracking — partition digits into valid IP segments |
| Letter Combinations of a Phone Number | Medium | Backtracking over digit-to-letter mappings |
