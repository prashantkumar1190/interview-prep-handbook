---
id: interleaving-string
title: Interleaving String
slug: /dsa/problems/interleaving-string
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Interleaving String

## Problem

Given strings s1, s2, and s3, return true if s3 is formed by an interleaving of s1 and s2. An interleaving preserves the relative order of characters from each original string.

## Approach

> **U:** Given s1, s2, s3; return true if s3 can be formed by interleaving s1 and s2 (preserving relative order in each); len(s3)=len(s1)+len(s2) is necessary.
> **M:** "Can partition a string into an interleaved sequence" → 2D DP: dp[i][j] = can s1[0..i-1] and s2[0..j-1] form s3[0..i+j-1]
> **R:** `s1="aab",s2="axy",s3="aaxaby"`: length matches; dp builds up with matching characters → `true` ✓ · Edge: len(s1)+len(s2)≠len(s3)→false immediately ✓

**`dp[i][j]` = can `s1[0..i-1]` and `s2[0..j-1]` interleave to form `s3[0..i+j-1]`.**

## Solution

```java
public boolean isInterleave(String s1, String s2, String s3) {
    int m = s1.length(), n = s2.length();
    if (m + n != s3.length()) return false;
    boolean[][] dp = new boolean[m + 1][n + 1];
    dp[0][0] = true;
    for (int i = 1; i <= m; i++) dp[i][0] = dp[i-1][0] && s1.charAt(i-1) == s3.charAt(i-1);
    for (int j = 1; j <= n; j++) dp[0][j] = dp[0][j-1] && s2.charAt(j-1) == s3.charAt(j-1);
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            dp[i][j] = (dp[i-1][j] && s1.charAt(i-1) == s3.charAt(i+j-1))
                     || (dp[i][j-1] && s2.charAt(j-1) == s3.charAt(i+j-1));
    return dp[m][n];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Edit Distance | Medium | Transform one string to another — 2D DP of same form |
| Distinct Subsequences | Hard | Count how many times s contains t — same 2D DP structure |
| Scramble String | Hard | Recursive split + memoization — harder variant of interleaving |
| Regular Expression Matching | Hard | Same 2D DP for pattern matching |
