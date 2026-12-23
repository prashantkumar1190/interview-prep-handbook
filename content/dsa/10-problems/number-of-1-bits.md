---
id: number-of-1-bits
title: Number of 1 Bits
slug: /dsa/problems/number-of-1-bits
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - bit-manipulation
---

# Number of 1 Bits

## Problem

Given a 32-bit unsigned integer, return the number of '1' bits (also known as the Hamming weight).

## Approach

> **U:** 32-bit unsigned integer; return count of set bits (1s); in Java, treat as unsigned (use `n != 0` not `n > 0` to avoid sign issues).
> **M:** "Count set bits" → Kernighan: n &= (n-1) removes lowest set bit each iteration; loop count = number of 1s
> **R:** n=11 (1011₂): 1011→1010 (count=1); 1010→1000 (count=2); 1000→0000 (count=3) → `3` ✓ · Edge: n=0→0; n=0xFFFFFFFF→32 ✓

**Kernighan's algorithm:** `n & (n-1)` removes the lowest set bit each iteration.

## Solution

```java
public int hammingWeight(int n) {
    int count = 0;
    while (n != 0) { n &= (n - 1); count++; }
    return count;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Counting Bits | Easy | Return array of popcount for 0..n — DP with bit trick |
| Hamming Distance | Easy | XOR two numbers then count 1-bits in result |
| Reverse Bits | Easy | 32 iterations shift-and-OR instead of counting |
| Power of Two | Easy | A power of 2 has exactly one set bit: `n > 0 && (n & (n-1)) == 0` |
