---
id: sum-of-two-integers
title: Sum of Two Integers
slug: /dsa/problems/sum-of-two-integers
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - bit-manipulation
---

# Sum of Two Integers

## Problem

Given two integers a and b, return the sum of the two integers without using the operators + and −.

## Approach

> **U:** Given two integers a and b; compute a+b without using + or − operators; handles negative numbers via two's complement; no overflow concern stated.
> **M:** "Add without + or −" → XOR gives sum without carry; AND<<1 gives carry; repeat until carry is 0
> **R:** a=1(01), b=3(11): XOR=10=2, carry=(01&11)<<1=10=2; XOR=00=0, carry=(10&10)<<1=100=4; XOR=100=4, carry=0 → `4` ✓ · Edge: a=0→b; negative works via two's complement ✓

**XOR gives sum without carry; AND + left shift gives carry. Repeat until no carry.**

## Solution

```java
public int getSum(int a, int b) {
    while (b != 0) {
        int carry = a & b;
        a ^= b;           // sum without carry
        b = carry << 1;   // carry shifted left
    }
    return a;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Add Binary | Easy | Same carry logic in base 2 strings instead of integers |
| Counting Bits | Easy | Count set bits — uses same bit-operation vocabulary |
| Single Number | Easy | XOR to cancel pairs — same XOR identity: a^a=0 |
| Bitwise AND of Numbers Range | Medium | Extend bit-operation reasoning to a range |
