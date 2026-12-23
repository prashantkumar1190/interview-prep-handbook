---
id: palindrome-partitioning
title: Palindrome Partitioning
slug: /dsa/problems/palindrome-partitioning
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Palindrome Partitioning

## Problem

Given a string s, partition it such that every substring of the partition is a palindrome. Return all possible palindrome partitioning of s.

## Approach

> **U:** Partition string s so EVERY substring is a palindrome; return all valid partitioning schemes; every scheme must cover the entire string; single characters are always palindromes.
> **M:** "Partition into valid groups" → Backtracking: try each prefix, check if palindrome, recurse on remainder (O(n·2^n))
> **R:** s="aab": try "a"(palin✓)→recurse "ab": try "a"✓→recurse "b"→ADD["a","a","b"]✓; try "ab"(not palin)→skip; try "aa"(palin✓)→recurse "b"→ADD["aa","b"]✓; try "aab"(not palin)→skip; result=[["a","a","b"],["aa","b"]] ✓ · Edge: single char → `[["x"]]` ✓; all same "aaa" → 4 partitions ✓

## Solution

```java
public List<List<String>> partition(String s) {
    List<List<String>> result = new ArrayList<>();
    backtrack(s, 0, new ArrayList<>(), result);
    return result;
}

private void backtrack(String s, int start, List<String> current, List<List<String>> result) {
    if (start == s.length()) { result.add(new ArrayList<>(current)); return; }
    for (int end = start + 1; end <= s.length(); end++) {
        String sub = s.substring(start, end);
        if (isPalin(sub)) {
            current.add(sub);
            backtrack(s, end, current, result);
            current.remove(current.size() - 1);
        }
    }
}

private boolean isPalin(String s) {
    int l = 0, r = s.length() - 1;
    while (l < r) if (s.charAt(l++) != s.charAt(r--)) return false;
    return true;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindrome Partitioning II | Hard | Minimum cuts (not all partitions) — DP is better than backtracking |
| Word Break | Medium | Partition string into dictionary words — check each prefix |
| Restore IP Addresses | Medium | Partition into exactly 4 valid segments with numeric constraints |
| Generate Parentheses | Medium | Backtrack but generate strings, not partitions of an existing string |
| Unique Binary Search Trees II | Medium | Structural enumeration — all BST shapes for 1..n |
