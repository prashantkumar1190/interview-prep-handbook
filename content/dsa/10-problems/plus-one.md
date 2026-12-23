---
id: plus-one
title: Plus One
slug: /dsa/problems/plus-one
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - math-geometry
---

# Plus One

## Problem

You are given a large integer represented as an integer array of digits. The digits are stored most-significant-digit first with no leading zeros. Increment the integer by one and return the resulting array of digits.

## Approach

> **U:** Non-empty array of digits representing a non-negative integer (no leading zeros except [0]); add one; digits are 0–9.
> **M:** "Carry propagation" → Traverse right-to-left; increment if digit < 9 and return; set to 0 and continue if digit == 9
> **R:** `[1,2,9]`: 9→0 carry; 2→3 no carry → `[1,3,0]` ✓ · Edge: `[9,9,9]`→`[1,0,0,0]` (new leading 1) ✓

## Solution

```java
public int[] plusOne(int[] digits) {
    for (int i = digits.length - 1; i >= 0; i--) {
        if (digits[i] < 9) { digits[i]++; return digits; }
        digits[i] = 0;
    }
    int[] result = new int[digits.length + 1];
    result[0] = 1;
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add to Array-Form of Integer | Easy | Add an integer to array-represented number — carry left |
| Plus One Linked List | Medium | Same carry propagation on a linked list |
| Multiply Strings | Medium | Grade-school multiplication without converting to int |
| Add Binary | Easy | Same carry logic in base 2 |
