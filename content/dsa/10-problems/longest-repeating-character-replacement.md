---
id: longest-repeating-character-replacement
title: Longest Repeating Character Replacement
slug: /dsa/problems/longest-repeating-character-replacement
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - sliding-window
---

# Longest Repeating Character Replacement

## Problem

Given a string of uppercase letters and an integer k, return the length of the longest substring containing the same letter after performing at most k character replacements.

## Approach

> **U:** Uppercase English letters only; replace at most k characters; return length of longest valid substring after replacements; k ≥ 0.
> **M:** "Window valid if (size − maxFreq) ≤ k" → Sliding window + count array; shrink when too many replacements needed (O(n))
> **R:** Trace `"AABABBA", k=1`: window "AA" size=2 maxCount=2 valid; expand to "AAB" (3-2=1≤1) valid; expand to "AABA" (4-3=1) valid; expand to "AABAB" (5-3=2>1) → shrink l; ... → `4` ✓ · Edge: `k=0` → longest run of a single char ✓

**Key insight:** A window is valid if `(window_size - count_of_most_frequent_char) <= k`.

## Complexity

O(n) time, O(26) = O(1) space.

## Solution

```java
public int characterReplacement(String s, int k) {
    int[] count = new int[26];
    int l = 0, maxCount = 0, maxLen = 0;
    for (int r = 0; r < s.length(); r++) {
        count[s.charAt(r) - 'A']++;
        maxCount = Math.max(maxCount, count[s.charAt(r) - 'A']);
        // Window invalid: need more replacements than k
        if ((r - l + 1) - maxCount > k) {
            count[s.charAt(l) - 'A']--;
            l++;
        }
        maxLen = Math.max(maxLen, r - l + 1);
    }
    return maxLen;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Substring Without Repeating Characters | Medium | No replacements; each char must be unique |
| Max Consecutive Ones III | Medium | Binary array; flip at most k zeros — simpler version |
| Longest Subarray of 1's After Deleting One Element | Medium | k=1 version for binary arrays |
| Minimum Number of Operations to Make Array Continuous | Hard | Different constraint on sorted nums |
| Max Consecutive Ones | Easy | No flips; baseline consecutive count |
