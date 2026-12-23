---
id: koko-eating-bananas
title: Koko Eating Bananas
slug: /dsa/problems/koko-eating-bananas
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - binary-search
---

# Koko Eating Bananas

## Problem

Koko must eat all piles of bananas within h hours. Each hour she eats at most k bananas from one pile. Find the minimum eating speed k.

## Approach

> **U:** piles[i] ≥ 1; h ≥ piles.length (always solvable); eat at most one pile per hour; return minimum integer speed k.
> **M:** "Minimize a value where feasibility is monotone" → Binary search on answer space [1, max(piles)]; check `sum(ceil(p/k)) ≤ h` (O(n log maxPiles))
> **R:** piles=[3,6,7,11], h=8: search [1,11]; k=6→hours=1+1+2+2=6≤8→result=6,r=5; k=3→hours=1+2+3+4=10>8→l=4; k=4→hours=1+2+2+3=8≤8→result=4,r=3→l>r → `4` ✓

**Pattern:** Binary search on the answer (1 to max pile). Check: at speed k, can we finish in ≤ h hours?

## Complexity

O(n log max(piles)) time, O(1) space.

## Solution

```java
public int minEatingSpeed(int[] piles, int h) {
    int l = 1, r = 0;
    for (int p : piles) r = Math.max(r, p);
    int result = r;
    while (l <= r) {
        int k = l + (r - l) / 2;
        long hours = 0;
        for (int p : piles) hours += (p + k - 1) / k;  // ceil(p/k)
        if (hours <= h) { result = k; r = k - 1; }
        else l = k + 1;
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Capacity to Ship Packages Within D Days | Medium | Binary search on ship capacity — same monotone feasibility pattern |
| Split Array Largest Sum | Hard | Binary search on max subarray sum — minimize the maximum |
| Minimum Number of Days to Make Bouquets | Medium | Binary search on days — bloom count feasibility |
| Find the Smallest Divisor Given a Threshold | Medium | Binary search on divisor — same ceil-sum pattern |
