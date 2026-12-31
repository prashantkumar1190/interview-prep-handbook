---
id: edit-distance
title: Edit Distance
slug: /dsa/problems/edit-distance
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 2d-dp
---

# Edit Distance

## Problem

Given two strings word1 and word2, return the minimum number of operations (insert, delete, replace a character — each costs 1) required to convert word1 to word2.

## Approach

> **U:** Two strings (can be empty); three operations each cost 1: insert, delete, replace; return min operations to convert word1 to word2.
> **M:** "Min operations to transform string" → 2D DP: dp[i][j] = min edits for word1[0..i-1] → word2[0..j-1]
> **R:** `"horse"→"ros"`: replace h→r, delete r, replace e→s → dp[5][3]=`3` ✓ · Edge: one empty → length of the other (all inserts/deletes) ✓

**`dp[i][j]` = min edits to convert `word1[0..i-1]` to `word2[0..j-1]`.** Three operations: insert, delete, replace.

## Solution

```java
public int minDistance(String word1, String word2) {
    int m = word1.length(), n = word2.length();
    int[][] dp = new int[m + 1][n + 1];
    for (int i = 0; i <= m; i++) dp[i][0] = i;
    for (int j = 0; j <= n; j++) dp[0][j] = j;
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            if (word1.charAt(i-1) == word2.charAt(j-1)) dp[i][j] = dp[i-1][j-1];
            else dp[i][j] = 1 + Math.min(dp[i-1][j-1], Math.min(dp[i-1][j], dp[i][j-1]));
    return dp[m][n];
}
```

**Transitions:** `dp[i-1][j-1]` = replace, `dp[i-1][j]` = delete from word1, `dp[i][j-1]` = insert into word1.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| One Edit Distance | Medium | Check if exactly one insert/delete/replace separates s and t |
| Minimum ASCII Delete Sum | Medium | Minimize ASCII cost of deletions to make strings equal |
| Shortest Common Supersequence | Medium | Build string containing both — len = len1 + len2 - LCS |
| Delete Operation for Two Strings | Medium | Only insert/delete allowed — reduce to LCS |
