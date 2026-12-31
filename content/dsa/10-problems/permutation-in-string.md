---
id: permutation-in-string
title: Permutation in String
slug: /dsa/problems/permutation-in-string
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - sliding-window
---

# Permutation in String

## Problem

Given two strings s1 and s2, return true if any permutation of s1 appears as a contiguous substring of s2.

## Approach

> **U:** s1 and s2 are lowercase; check if any permutation of s1 is a contiguous substring of s2; s1 may be longer than s2 (return false); return bool.
> **M:** "Fixed-size window matching frequency" → Slide window of size |s1|, compare char freq arrays (O(n))
> **R:** Trace `s1="ab", s2="eidbaooo"`: need={a:1,b:1}; window "ei"→no; "id"→no; "db"→no; "ba"={b:1,a:1} → matches → `true` ✓ · Edge: `s1="a", s2="b"` → no position matches → `false` ✓

Fixed-size window (size = s1.length()). Compare character frequency arrays.

## Complexity

O(n) time, O(26) = O(1) space.

## Solution

```java
public boolean checkInclusion(String s1, String s2) {
    if (s1.length() > s2.length()) return false;
    int[] need = new int[26], window = new int[26];
    for (char c : s1.toCharArray()) need[c - 'a']++;
    for (int i = 0; i < s1.length(); i++) window[s2.charAt(i) - 'a']++;
    if (Arrays.equals(need, window)) return true;
    for (int i = s1.length(); i < s2.length(); i++) {
        window[s2.charAt(i) - 'a']++;
        window[s2.charAt(i - s1.length()) - 'a']--;
        if (Arrays.equals(need, window)) return true;
    }
    return false;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find All Anagrams in a String | Medium | Same approach; return all start indices instead of bool |
| Minimum Window Substring | Hard | Variable window; find the smallest window containing all of t |
| Group Anagrams | Medium | Group by sorted form — different structure, same anagram idea |
| Scramble String | Hard | Recursive permutation check with memoization |
| Valid Anagram | Easy | Fixed sizes, no sliding — just frequency compare |
