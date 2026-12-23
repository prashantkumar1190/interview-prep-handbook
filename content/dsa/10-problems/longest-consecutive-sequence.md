---
id: longest-consecutive-sequence
title: Longest Consecutive Sequence
slug: /dsa/problems/longest-consecutive-sequence
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Longest Consecutive Sequence

## Problem

Given an unsorted integer array, return the length of the longest sequence of consecutive integers (e.g. `[1,2,3,4]`). Must run in O(n) time.

## Approach

> **U:** Unsorted array of ints; find the length of the longest sequence of consecutive integers; O(n) time required; can have duplicates (ignore them).
> **M:** "Consecutive sequence detection" → HashSet + only start counting at sequence heads where `n-1` not in set (O(n))
> **R:** Trace `[100,4,200,1,3,2]`: set={100,4,200,1,3,2}; check 1: 0 not in set → count 1,2,3,4 → length 4; check 100: 99 not in set → length 1 → `4` ✓ · Edge: `[]` → best=0 → `0` ✓

**Key insight:** Only start counting from the beginning of a sequence (where `n-1` is NOT in the set). Prevents O(n²) re-counting.

## Complexity

O(n) time, O(n) space.

## Solution

```java
public int longestConsecutive(int[] nums) {
    Set<Integer> numSet = new HashSet<>();
    for (int n : nums) numSet.add(n);

    int best = 0;
    for (int n : numSet) {
        if (!numSet.contains(n - 1)) {   // start of a sequence
            int length = 1;
            while (numSet.contains(n + length)) length++;
            best = Math.max(best, length);
        }
    }
    return best;
}
```

**Why O(n):** Every number is visited at most twice — once in outer loop, once in inner while.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Increasing Subsequence | Medium | Elements don't need consecutive values — DP or patience sort |
| Longest Arithmetic Subsequence | Medium | Allow any common difference, not just ±1 |
| Max Consecutive Ones | Easy | Binary array; count run of 1s — no hash set needed |
| Max Consecutive Ones III | Medium | Allow k zero flips — sliding window |
| Number of Consecutive 1s in Binary | Easy | Bit manipulation; check run of set bits |
