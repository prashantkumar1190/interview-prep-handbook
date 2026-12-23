---
id: single-number
title: Single Number
slug: /dsa/problems/single-number
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - bit-manipulation
---

# Single Number

## Problem

Given a non-empty array of integers where every element appears twice except for one, find that single element. Your solution must run in O(n) time and O(1) extra space.

## Approach

> **U:** Non-empty array; every element appears exactly twice except one; return the element that appears once; O(n) time, O(1) space required.
> **M:** "Duplicate detection, XOR trick" → XOR all elements: a^a=0 (duplicates cancel), 0^x=x (unique survives)
> **R:** `[2,2,1]`: 0^2=2; 2^2=0; 0^1=1 → `1` ✓ · Edge: `[1]`→1; `[4,1,2,1,2]`→4 ✓

**XOR cancels duplicates.** `a ^ a = 0`, `a ^ 0 = a`.

## Solution

```java
public int singleNumber(int[] nums) {
    int result = 0;
    for (int n : nums) result ^= n;
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Single Number II | Medium | Every element appears 3× except one — bit counter mod 3 |
| Single Number III | Medium | Two unique elements — XOR then split on set bit |
| Find the Difference | Easy | Same XOR trick: find the extra letter added to t |
| Missing Number | Easy | XOR indices and values — missing number survives |
