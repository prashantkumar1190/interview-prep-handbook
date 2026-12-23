---
id: find-the-duplicate-number
title: Find the Duplicate Number
slug: /dsa/problems/find-the-duplicate-number
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - linked-list
---

# Find the Duplicate Number

## Problem

Given n+1 integers all in [1,n] with exactly one duplicate, find the duplicate without modifying the array and using O(1) extra space.

## Approach

> **U:** Array of n+1 integers in range [1,n]; exactly one duplicate (may appear multiple times); can't modify array; O(1) extra space required (rules out sort and HashSet).
> **M:** "Duplicate creates cycle in implicit linked list" → Floyd's cycle detection: treat nums[i] as pointer to nums[nums[i]]; cycle entry = duplicate (O(n), O(1) space)
> **R:** nums=[1,3,4,2,2]: phase1: slow=nums[0]=1,fast=nums[nums[0]]=3; slow=3,fast=nums[nums[3]]=nums[2]=4; slow=2,fast=nums[nums[4]]=nums[2]=4 — wait, slow=nums[3]=2,fast=nums[nums[2]]=nums[4]=2 → meet at 2; phase2: slow2=1,slow=2; slow2=nums[1]=3,slow=nums[2]=4; slow2=nums[3]=2,slow=nums[4]=2 → `2` ✓

**Pattern:** Floyd's cycle detection. Array values as "next" pointers — a duplicate creates a cycle.

## Complexity

O(n) time, O(1) space.

## Solution

```java
public int findDuplicate(int[] nums) {
    int slow = nums[0], fast = nums[0];
    // Phase 1: Find intersection inside cycle
    do {
        slow = nums[slow];
        fast = nums[nums[fast]];
    } while (slow != fast);
    // Phase 2: Find entry to cycle (the duplicate)
    int slow2 = nums[0];
    while (slow != slow2) {
        slow = nums[slow];
        slow2 = nums[slow2];
    }
    return slow;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Linked List Cycle II | Medium | Same Floyd's algorithm — explicitly on a linked list not an array |
| Missing Number | Easy | XOR or Gauss sum — find missing rather than duplicate |
| Find All Duplicates in an Array | Medium | Multiple duplicates — sign-flip O(1) space trick |
| First Missing Positive | Hard | Cyclic sort to find missing — different O(1) trick |
