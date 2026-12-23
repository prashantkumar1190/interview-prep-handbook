---
id: word-break
title: Word Break
slug: /dsa/problems/word-break
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Word Break

## Problem

Given a string s and a dictionary of words, return true if s can be segmented into one or more dictionary words. Words in the dictionary may be reused.

## Approach

> **U:** String s and a list of valid words (reusable); return true if s can be fully segmented; case-sensitive; empty string is trivially true.
> **M:** "Can partition a string using a set" → DP: dp[i] = any j where dp[j]=true and s[j..i-1] ∈ dict
> **R:** `s="leetcode", dict=["leet","code"]`: dp[4]=T (s[0..3]="leet"); dp[8]=T (dp[4] and s[4..7]="code") → `true` ✓ · Edge: `"catsandog"`→false ✓

**`dp[i]` = true if `s[0..i-1]` can be segmented using the word dictionary.**

## Solution

```java
public boolean wordBreak(String s, List<String> wordDict) {
    Set<String> dict = new HashSet<>(wordDict);
    boolean[] dp = new boolean[s.length() + 1];
    dp[0] = true;
    for (int i = 1; i <= s.length(); i++)
        for (int j = 0; j < i; j++)
            if (dp[j] && dict.contains(s.substring(j, i))) { dp[i] = true; break; }
    return dp[s.length()];
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Word Break II | Hard | Return all valid segmentations — backtracking with DP memoization |
| Concatenated Words | Hard | Each word must be formed from other words in the list |
| Palindrome Partitioning II | Hard | Min cuts to partition string into palindromes |
| Decode Ways | Medium | Same boolean DP — fixed alphabet instead of dictionary |
