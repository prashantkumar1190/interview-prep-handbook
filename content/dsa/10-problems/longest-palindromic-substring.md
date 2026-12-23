---
id: longest-palindromic-substring
title: Longest Palindromic Substring
slug: /dsa/problems/longest-palindromic-substring
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - 1d-dp
---

# Longest Palindromic Substring

## Problem

Given a string s, return the longest substring that is a palindrome. If multiple answers exist, return any.

## Approach

> **U:** Return one longest palindromic substring (if ties, any is fine); length ≥ 1; a single character is always a palindrome.
> **M:** "Palindrome" → Expand around center for both odd and even lengths; track best start and length
> **R:** `"babad"`: center a(1)→"aba"(len 3); center b(2)→"bab"(len 3) → `"bab"` or `"aba"` ✓ · Edge: `"a"`→"a" ✓

**Expand around center.** For each index, try both odd (single char) and even (two chars) centers.

## Solution

```java
public String longestPalindrome(String s) {
    int start = 0, maxLen = 1;
    for (int i = 0; i < s.length(); i++) {
        int odd = expand(s, i, i), even = expand(s, i, i + 1);
        int len = Math.max(odd, even);
        if (len > maxLen) { maxLen = len; start = i - (len - 1) / 2; }
    }
    return s.substring(start, start + maxLen);
}

private int expand(String s, int l, int r) {
    while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) { l--; r++; }
    return r - l - 1;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindromic Substrings | Medium | Count all palindromes instead of returning longest |
| Palindrome Partitioning | Medium | Backtracking to find all palindrome partitions |
| Shortest Palindrome | Hard | Add minimum chars to front to make palindrome |
| Longest Palindromic Subsequence | Medium | DP — subsequence, not substring |
| Valid Palindrome II | Easy | Can delete at most one character |
