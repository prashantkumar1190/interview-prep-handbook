---
id: missing-number
title: Missing Number
slug: /dsa/problems/missing-number
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - bit-manipulation
---

# Missing Number

## Problem

Given an array nums containing n distinct numbers in the range [0, n], return the one number in the range that is missing from the array.

## Approach

> **U:** Array of n distinct numbers in range [0, n]; exactly one number is missing; return it; O(n) time, O(1) space preferred.
> **M:** "Duplicate/missing detection, XOR trick" → XOR all indices 0..n and all values; pairs cancel leaving the missing number
> **R:** `[3,0,1]`: n=3; init result=3; XOR 0^3=3, 1^0=2, 2^1=3, (n=3 already in result) → missing=`2` ✓ · Alt: sum formula n*(n+1)/2 - sum(nums) ✓

**XOR all indices and values.** The number that doesn't cancel is the missing one.

## Solution

```java
public int missingNumber(int[] nums) {
    int result = nums.length;
    for (int i = 0; i < nums.length; i++) result ^= i ^ nums[i];
    return result;
}
```

**Alternative (sum formula):** `n*(n+1)/2 - sum(nums)`.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find the Duplicate Number | Medium | Only one duplicate in [1..n] — Floyd's cycle detection O(1) space |
| Find All Numbers Disappeared in an Array | Medium | Multiple missing — mark visited by negating at index |
| First Missing Positive | Hard | Missing positive integer — O(n) time, O(1) space with index tricks |
| Single Number | Easy | Same XOR cancel-pairs principle |
