---
id: pow-x-n
title: Pow(x, n)
slug: /dsa/problems/pow-x-n
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - math-geometry
---

# Pow(x, n)

## Problem

Implement pow(x, n), which calculates x raised to the power n (i.e., x^n). Handle both positive and negative exponents.

## Approach

> **U:** x is a double; n is a 32-bit integer (can be negative or zero); return x^n; must handle n=Integer.MIN_VALUE (overflow trap — convert to long immediately).
> **M:** "Fast power / large exponent" → Repeated squaring: if n is odd multiply result by x, always square x and halve n (O(log n))
> **R:** x=2.0, n=10: n even: x=4,n=5(odd)→res*=4; x=16,n=2→x=256,n=1(odd)→res*=256; res=4*256=1024=2^10 ✓ · Edge: n=0→1.0; n<0→invert x ✓

**Halve the exponent each step.** O(log n).

## Solution

```java
public double myPow(double x, int n) {
    long N = n;  // use long to handle Integer.MIN_VALUE
    if (N < 0) { x = 1 / x; N = -N; }
    double result = 1;
    while (N > 0) {
        if ((N & 1) == 1) result *= x;
        x *= x;
        N >>= 1;
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sqrt(x) | Easy | Integer square root — binary search or Newton's method |
| Super Pow | Medium | x^n mod 1337 for very large n given as array |
| Count Primes | Medium | Sieve of Eratosthenes — log-scale prime elimination |
| Fast Matrix Exponentiation | Medium | Raise a matrix to power n — same repeated-squaring |
