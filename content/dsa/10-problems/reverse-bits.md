---
id: reverse-bits
title: Reverse Bits
slug: /dsa/problems/reverse-bits
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - bit-manipulation
---

# Reverse Bits

## Problem

Reverse the bits of a given 32-bit unsigned integer and return the result as an unsigned integer.

## Approach

> **U:** 32-bit unsigned integer; return integer formed by reversing all 32 bits (not just significant bits); treat as unsigned throughout.
> **M:** "Reverse bit order" → Shift result left and OR in last bit of n; shift n right; repeat exactly 32 times
> **R:** n=43261596 (00000010100101000001111010011100₂): reversed → 00111001011110000010100101000000₂ = `964176192` ✓ · Edge: n=0→0; n=1→2^31 ✓

**Swap bit by bit from both ends.**

## Solution

```java
public int reverseBits(int n) {
    int result = 0;
    for (int i = 0; i < 32; i++) {
        result = (result << 1) | (n & 1);
        n >>= 1;
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Number of 1 Bits | Easy | Count set bits instead of reversing order |
| Reverse Integer | Medium | Reverse decimal digits with overflow check — no bit tricks |
| Bitwise AND of Numbers Range | Medium | Common prefix of all numbers in [m, n] |
| Power of Two | Easy | Check single bit set: `n > 0 && (n & (n-1)) == 0` |
