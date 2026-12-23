---
id: happy-number
title: Happy Number
slug: /dsa/problems/happy-number
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - math-geometry
---

# Happy Number

## Problem

Starting with any positive integer n, replace it with the sum of the squares of its digits and repeat. Numbers for which this process eventually reaches 1 are happy numbers. Return true if n is a happy number.

## Approach

> **U:** Positive integer; repeatedly replace with sum of squares of digits; return true if reaches 1; non-happy numbers cycle forever.
> **M:** "Cycle detection in a sequence" → HashSet to detect revisit; or Floyd's fast/slow pointer on the digit-square sequence
> **R:** n=19: 1²+9²=82→8²+2²=68→6²+8²=100→1²+0²+0²=1 → `true` ✓ · Edge: n=1→true immediately ✓

**Detect cycle with Floyd's or a HashSet.** A happy number eventually reaches 1; others cycle.

## Solution

```java
public boolean isHappy(int n) {
    Set<Integer> seen = new HashSet<>();
    while (n != 1) {
        if (!seen.add(n)) return false;
        int next = 0;
        while (n > 0) { int d = n % 10; next += d * d; n /= 10; }
        n = next;
    }
    return true;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Linked List Cycle | Easy | Same cycle detection — Floyd's slow/fast is cleaner |
| Perfect Squares | Medium | Min squares summing to n — DP or BFS |
| Add Digits | Easy | Digit sum to single digit — digital root formula |
| Ugly Number | Easy | Check if number factors only into 2, 3, 5 |
