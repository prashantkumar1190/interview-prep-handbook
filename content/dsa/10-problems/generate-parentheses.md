---
id: generate-parentheses
title: Generate Parentheses
slug: /dsa/problems/generate-parentheses
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - stack
---

# Generate Parentheses

## Problem

Given n pairs of parentheses, return all combinations of well-formed (correctly nested) parenthesis strings of length 2n.

## Approach

> **U:** n pairs of parentheses; return all well-formed combinations; n ≥ 1; order doesn't matter.
> **M:** "Count/enumerate combinations" → Backtracking with open/close counters; prune invalid branches (O(4^n/√n) results)
> **R:** n=2: open<2 add `(` → `((` → close<open add `)` → `(()` → `)` → `(())`; also `()(` → `()()` → 2 strings ✓ · Edge: n=1 → `["()"]` ✓

Backtracking. Rule: add `(` if `open < n`; add `)` if `close < open`.

## Complexity

O(4^n / √n) — the nth Catalan number gives the count of valid strings; each has length 2n.

## Solution

```java
public List<String> generateParenthesis(int n) {
    List<String> result = new ArrayList<>();
    backtrack(result, "", 0, 0, n);
    return result;
}

private void backtrack(List<String> result, String current, int open, int close, int n) {
    if (current.length() == 2 * n) {
        result.add(current);
        return;
    }
    if (open < n) backtrack(result, current + "(", open + 1, close, n);
    if (close < open) backtrack(result, current + ")", open, close + 1, n);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Parentheses | Easy | Validate a given string — not generate all possibilities |
| Letter Combinations of a Phone Number | Medium | Backtrack over character choices, not bracket counts |
| N-Queens | Hard | Backtracking with stricter positional constraints per row |
| Palindrome Partitioning | Medium | Backtrack over partition points with palindrome check |
