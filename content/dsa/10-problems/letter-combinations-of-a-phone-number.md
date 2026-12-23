---
id: letter-combinations-of-a-phone-number
title: Letter Combinations of a Phone Number
slug: /dsa/problems/letter-combinations-of-a-phone-number
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - backtracking
---

# Letter Combinations of a Phone Number

## Problem

Given a string containing digits from 2-9, return all possible letter combinations that the number could represent on a phone keypad. Return an empty list if the input is empty.

## Approach

> **U:** Input is a string of digits 2-9; each digit maps to 2-4 letters (standard phone keypad); return all possible letter combinations; empty input → empty list (not list with empty string); no digit 0 or 1.
> **M:** "Enumerate combinations from multiple sets" → Backtracking: at each digit pick one letter, recurse on next digit (O(4^n · n))
> **R:** digits="23": digit 2→{a,b,c}, digit 3→{d,e,f}; pick 'a': recurse on '3'→"ad"✓"ae"✓"af"✓; pick 'b'→"bd"✓"be"✓"bf"✓; pick 'c'→"cd"✓"ce"✓"cf"✓; return all 9 ✓ · Edge: `""` → `[]` ✓; single digit "2" → `["a","b","c"]` ✓

## Solution

```java
private static final String[] KEYS = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};

public List<String> letterCombinations(String digits) {
    if (digits.isEmpty()) return new ArrayList<>();
    List<String> result = new ArrayList<>();
    backtrack(digits, 0, new StringBuilder(), result);
    return result;
}

private void backtrack(String digits, int idx, StringBuilder current, List<String> result) {
    if (idx == digits.length()) { result.add(current.toString()); return; }
    for (char c : KEYS[digits.charAt(idx) - '0'].toCharArray()) {
        current.append(c);
        backtrack(digits, idx + 1, current, result);
        current.deleteCharAt(current.length() - 1);
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Combination Sum | Medium | Pick numbers summing to target (pick-or-skip per element, not per digit) |
| Permutations | Medium | Same enumerate-all structure but elements not keyed to fixed sets |
| Generate Parentheses | Medium | Enumerate strings via backtrack with open/close count constraints |
| Binary Watch | Easy | Pick k bits from two sets (hours/minutes) — same multi-set enumeration |
| Generalized Abbreviation | Medium | At each character: keep it or abbreviate it — similar recursive branching |
