---
id: minimum-window-substring
title: Minimum Window Substring
slug: /dsa/problems/minimum-window-substring
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - sliding-window
---

# Minimum Window Substring

## Problem

Given strings s and t, return the minimum window substring of s that contains every character in t (including duplicates). Return `""` if no such window exists.

## Approach

> **U:** s and t non-empty ASCII strings; find smallest substring of s containing all chars of t (with counts); t may have duplicate chars; return "" if no valid window exists.
> **M:** "Variable window shrink when all required chars satisfied" → Sliding window + two frequency maps + `formed` counter (O(n))
> **R:** Trace `s="ADOBECODEBANC", t="ABC"`: expand until formed=3 at "ADOBEC"; shrink → remove A, formed=2; expand right for next A; eventually contract to "BANC" → `"BANC"` ✓ · Edge: `s="a", t="aa"` → can't satisfy count 2 → `""` ✓

Variable window with two counters. `formed` tracks how many unique chars in `t` are satisfied.

## Complexity

O(n) time, O(|t|) space for the maps.

## Solution

```java
public String minWindow(String s, String t) {
    if (t.isEmpty()) return "";
    Map<Character, Integer> need = new HashMap<>(), have = new HashMap<>();
    for (char c : t.toCharArray()) need.merge(c, 1, Integer::sum);
    int formed = 0, required = need.size();
    int l = 0;
    String result = "";
    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        have.merge(c, 1, Integer::sum);
        if (need.containsKey(c) && have.get(c).equals(need.get(c))) formed++;
        while (formed == required) {
            if (result.isEmpty() || r - l + 1 < result.length())
                result = s.substring(l, r + 1);
            char left = s.charAt(l);
            have.merge(left, -1, Integer::sum);
            if (need.containsKey(left) && have.get(left) < need.get(left)) formed--;
            l++;
        }
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Permutation in String | Medium | Fixed window; boolean result instead of shortest window |
| Find All Anagrams in a String | Medium | Fixed window; collect all matching start positions |
| Minimum Window Subsequence | Hard | Subsequence instead of substring — chars must appear in order |
| Smallest Range Covering Elements from K Lists | Hard | Multi-list generalization of minimum window |
| Subarrays with K Different Integers | Hard | Exactly-k = at-most-k minus at-most-(k-1) |
