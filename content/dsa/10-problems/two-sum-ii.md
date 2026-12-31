---
id: two-sum-ii
title: Two Sum II
slug: /dsa/problems/two-sum-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - two-pointers
---

# Two Sum II

## Problem

Given a sorted array, find two numbers that add up to a target. Return their 1-indexed positions. Exactly one solution exists; each element may be used at most once.

## Approach

> **U:** Array sorted ascending; exactly one solution; return 1-indexed result; can't reuse same element; ints can be negative.
> **M:** "Sorted pair sum" → Two pointers converging: sum too small → move left right; sum too large → move right left (O(n))
> **R:** Trace `[2,7,11,15], target=9`: l=0,r=3 sum=17>9 → r--; l=0,r=2 sum=13>9 → r--; l=0,r=1 sum=9 → `[1,2]` ✓ · Edge: `[-3,0,3,4], target=0` → l=0,r=3 sum=1>0 r--; l=0,r=2 sum=0 → `[1,3]` ✓

Two pointers. If sum too small, move left pointer right. If too large, move right pointer left.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public int[] twoSum(int[] numbers, int target) {
    int l = 0, r = numbers.length - 1;
    while (l < r) {
        int sum = numbers[l] + numbers[r];
        if (sum == target) return new int[]{l + 1, r + 1};  // 1-indexed
        else if (sum < target) l++;
        else r--;
    }
    return new int[]{};
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum (unsorted) | Easy | Input unsorted → hash map for O(n); two pointers won't work |
| 3Sum | Medium | Fix one element, two pointers for the remaining pair |
| 4Sum | Medium | Fix two outer elements O(n²), two pointers for inner pair |
| Two Sum Less Than K | Easy | Sorted; find maximum pair sum ≤ k using same two-pointer |
| Pair with Given Difference | Easy | Find two elements where `a - b == k`; sorted + two pointers |
