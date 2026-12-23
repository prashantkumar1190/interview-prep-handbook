---
id: palindromic-substrings
title: Palindromic Substrings
slug: /dsa/problems/palindromic-substrings
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Palindromic Substrings

## Problem

Count and return the number of palindromic substrings in s. A substring is a contiguous sequence of characters; two substrings at different positions count separately even if they are the same string.

## Approach

> **U:** Count all palindromic substrings (including single chars; duplicates at different positions are counted separately); length ≥ 1.
> **M:** "Count palindromes" → Expand around each center (odd and even); each successful expansion adds one palindrome
> **R:** `"abc"`: 3 single chars; no longer palindromes → `3` ✓ · `"aaa"`: a,a,a + aa(0-1),aa(1-2) + aaa = `6` ✓

**Count all palindromes using expand-around-center.**

## Solution

```java
public int countSubstrings(String s) {
    int count = 0;
    for (int i = 0; i < s.length(); i++) {
        count += countFromCenter(s, i, i);    // odd
        count += countFromCenter(s, i, i+1);  // even
    }
    return count;
}

private int countFromCenter(String s, int l, int r) {
    int count = 0;
    while (l >= 0 && r < s.length() && s.charAt(l--) == s.charAt(r++)) count++;
    return count;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Palindromic Substring | Medium | Return the longest one instead of counting all |
| Palindrome Partitioning | Medium | Backtracking — partition entire string into palindromes |
| Count Different Palindromic Subsequences | Hard | Count distinct palindromic subsequences — DP |
| Palindrome Pairs | Hard | HashMap of reversed strings for O(n·k) |
