---
id: longest-common-subsequence
title: Longest Common Subsequence
slug: /dsa/problems/longest-common-subsequence
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Longest Common Subsequence

## Problem

Given two strings text1 and text2, return the length of their longest common subsequence. A subsequence is formed by deleting some (possibly zero) characters without changing the relative order of the remaining characters.

## Approach

> **U:** Two strings (may differ in length); find length of longest common subsequence (not substring, can skip chars); empty input returns 0.
> **M:** "Longest common structure between two sequences" → 2D DP: dp[i][j] = LCS of text1[0..i-1] and text2[0..j-1]
> **R:** `"abcde"`, `"ace"`: `dp[1][1]('a'='a')=1`, `dp[3][2]('c'='c')=2`, `dp[5][3]('e'='e')=3` → `3` ✓ · Edge: no common chars→0 ✓

**`dp[i][j]` = LCS length of `text1[0..i-1]` and `text2[0..j-1]`.**

## Solution

```java
public int longestCommonSubsequence(String text1, String text2) {
    int m = text1.length(), n = text2.length();
    int[][] dp = new int[m + 1][n + 1];
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            if (text1.charAt(i-1) == text2.charAt(j-1)) dp[i][j] = dp[i-1][j-1] + 1;
            else dp[i][j] = Math.max(dp[i-1][j], dp[i][j-1]);
    return dp[m][n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Edit Distance | Medium | Extend LCS — count insert/delete/replace operations |
| Longest Common Substring | Medium | dp[i][j]=0 on mismatch (substring, not subsequence) |
| Delete Operation for Two Strings | Medium | Min deletes = len1 + len2 - 2 * LCS |
| Shortest Common Supersequence | Medium | Build string containing both — len = len1 + len2 - LCS |
