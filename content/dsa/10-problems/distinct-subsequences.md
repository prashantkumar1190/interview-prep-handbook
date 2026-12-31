---
id: distinct-subsequences
title: Distinct Subsequences
slug: /dsa/problems/distinct-subsequences
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - 2d-dp
---

# Distinct Subsequences

## Problem

Given strings s and t, return the number of distinct subsequences of s which equals t. Each character in s can be used only once per subsequence selection.

## Approach

> **U:** Count how many distinct ways s contains t as a subsequence; each character in s used at most once per selection; can be large (use long internally).
> **M:** "Count distinct subsequences" → 2D DP: dp[i][j] = count of distinct subseqs of s[0..i-1] equal to t[0..j-1]
> **R:** `s="rabbbit",t="rabbit"`: three 'b's available, two needed → `3` distinct selections ✓ · Edge: t longer than s → 0 ✓

**`dp[i][j]` = number of distinct subsequences of `s[0..i-1]` that equal `t[0..j-1]`.**

## Solution

```java
public int numDistinct(String s, String t) {
    int m = s.length(), n = t.length();
    long[][] dp = new long[m + 1][n + 1];
    for (int i = 0; i <= m; i++) dp[i][0] = 1;
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++) {
            dp[i][j] = dp[i-1][j];
            if (s.charAt(i-1) == t.charAt(j-1)) dp[i][j] += dp[i-1][j-1];
        }
    return (int) dp[m][n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| LCS | Medium | Longest common subsequence — maximize length instead of count |
| Edit Distance | Medium | Min operations to convert — replace instead of only skip |
| Interleaving String | Medium | Can s3 be formed by interleaving s1 and s2? |
| Number of Matching Subsequences | Medium | Count how many words in dictionary appear as subsequences in s |
