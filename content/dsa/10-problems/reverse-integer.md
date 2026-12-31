---
id: reverse-integer
title: Reverse Integer
slug: /dsa/problems/reverse-integer
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - bit-manipulation
---

# Reverse Integer

## Problem

Given a signed 32-bit integer x, return x with its digits reversed. If reversing x causes the value to go outside the signed 32-bit integer range [-2³¹, 2³¹ - 1], return 0.

## Approach

> **U:** 32-bit signed integer; reverse digits; return 0 if result overflows [-2^31, 2^31-1]; leading zeros vanish after reversal (e.g., 120 → 21).
> **M:** "Digit extraction with overflow check" → Extract last digit via %10, build result; check overflow BEFORE multiplying by 10
> **R:** x=123: digit=3,x=12,res=3; digit=2,x=1,res=32; digit=1,x=0,res=321 → `321` ✓ · Edge: x=-120→-21; x=1000000003→overflow→`0` ✓

**Extract last digit, build result, check for overflow.**

## Solution

```java
public int reverse(int x) {
    int result = 0;
    while (x != 0) {
        int digit = x % 10;
        x /= 10;
        if (result > Integer.MAX_VALUE / 10 || (result == Integer.MAX_VALUE / 10 && digit > 7)) return 0;
        if (result < Integer.MIN_VALUE / 10 || (result == Integer.MIN_VALUE / 10 && digit < -8)) return 0;
        result = result * 10 + digit;
    }
    return result;
}
```

**Overflow check:** `Integer.MAX_VALUE = 2147483647` ends in 7; `Integer.MIN_VALUE = -2147483648` ends in -8.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Palindrome Number | Easy | Same digit extraction — check if digits read same both ways |
| String to Integer (atoi) | Medium | Parse integer from string with leading spaces and overflow check |
| Reverse Bits | Easy | Reverse bit order instead of decimal digits |
| Plus One | Easy | Increment digit array — carry propagation left |
