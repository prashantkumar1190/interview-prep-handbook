---
id: top-k-frequent-elements
title: Top K Frequent Elements
slug: /dsa/problems/top-k-frequent-elements
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - arrays-hashing
---

# Top K Frequent Elements

## Problem

Given an integer array and an integer k, return the k most frequent elements in any order.

## Approach

> **U:** Array of ints; k guaranteed valid (1 ≤ k ≤ unique elements); return any ordering of the k most frequent; ints can be negative.
> **M:** "Top K by frequency" → Bucket sort on frequency (O(n)) or min-heap size k (O(n log k))
> **R:** Trace `[1,1,1,2,2,3], k=2`: freq={1:3,2:2,3:1}; buckets[3]=[1], buckets[2]=[2]; iterate from back → `[1,2]` ✓ · Edge: `[1], k=1` → freq={1:1} → `[1]` ✓

**Approach A — heap:** Push all into a min-heap of size k. O(n log k).

**Approach B — bucket sort:** Since max frequency ≤ n, use array indexed by frequency. O(n).

## Complexity

O(n) bucket sort approach; O(n log k) heap approach.

## Solution

```java
public int[] topKFrequent(int[] nums, int k) {
    Map<Integer, Integer> count = new HashMap<>();
    for (int n : nums) count.merge(n, 1, Integer::sum);

    // Bucket sort: index = frequency
    List<Integer>[] buckets = new List[nums.length + 1];
    for (int n : count.keySet()) {
        int freq = count.get(n);
        if (buckets[freq] == null) buckets[freq] = new ArrayList<>();
        buckets[freq].add(n);
    }

    int[] result = new int[k];
    int idx = 0;
    for (int i = buckets.length - 1; i >= 0 && idx < k; i--) {
        if (buckets[i] != null) {
            for (int n : buckets[i]) {
                if (idx < k) result[idx++] = n;
            }
        }
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Single element by rank — quickselect O(n) avg or heap O(n log k) |
| Top K Frequent Words | Medium | Same approach; ties broken lexicographically |
| Sort Characters By Frequency | Medium | Full sort by frequency descending, not just top k |
| K Closest Points to Origin | Medium | Min-heap or quickselect on Euclidean distance |
| Find K Pairs with Smallest Sums | Medium | Min-heap over (u+v) pairs from two sorted arrays |
