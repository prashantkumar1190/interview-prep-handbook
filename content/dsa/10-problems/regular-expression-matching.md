---
id: regular-expression-matching
title: Regular Expression Matching
slug: /dsa/problems/regular-expression-matching
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - 2d-dp
---

# Regular Expression Matching

## Problem

Implement regular expression matching with `.` (matches any single character) and `*` (matches zero or more of the preceding element). The match must cover the entire input string.

## Approach

> **U:** Pattern with `.` (any single char) and `*` (zero or more of preceding char); full string must match (not substring); `*` always has a preceding char in a valid pattern.
> **M:** "Can string match a pattern with wildcards" → 2D DP: `*` case = zero occurrences (dp[i][j-2]) or one+ (dp[i-1][j] if char matches)
> **R:** `s="aab",p="c*a*b"`: dp[0][2]=T (c*→zero c's); dp[0][4]=T (a*→zero a's); dp[2][4]=T; `dp[3][5](b=b)=T` → `true` ✓ · Edge: `s="",p="a*"`→T (zero a's) ✓

**`dp[i][j]` = does `s[0..i-1]` match `p[0..j-1]`.** `*` matches zero or more of the preceding element.

## Solution

```java
public boolean isMatch(String s, String p) {
    int m = s.length(), n = p.length();
    boolean[][] dp = new boolean[m + 1][n + 1];
    dp[0][0] = true;
    for (int j = 2; j <= n; j += 2) dp[0][j] = p.charAt(j-1) == '*' && dp[0][j-2];
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++) {
            if (p.charAt(j-1) == '*') {
                dp[i][j] = dp[i][j-2];  // zero occurrences
                if (p.charAt(j-2) == '.' || p.charAt(j-2) == s.charAt(i-1))
                    dp[i][j] = dp[i][j] || dp[i-1][j];  // one or more
            } else if (p.charAt(j-1) == '.' || p.charAt(j-1) == s.charAt(i-1)) {
                dp[i][j] = dp[i-1][j-1];
            }
        }
    return dp[m][n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Wildcard Matching | Hard | `*` matches any sequence (not tied to preceding char) — simpler DP |
| Is Subsequence | Easy | Check if s is a subsequence of t — greedy two pointers |
| Interleaving String | Medium | Same 2D DP structure — boolean reachability |
| Find All Anagrams in a String | Medium | Sliding window with frequency map — different kind of matching |
