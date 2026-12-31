---
id: kth-largest-element-in-an-array
title: Kth Largest Element in an Array
slug: /dsa/problems/kth-largest-element-in-an-array
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - heap
---

# Kth Largest Element in an Array

## Problem

Given an integer array nums and an integer k, return the kth largest element in sorted order (not the kth distinct element). Elements may be negative and duplicates are allowed.

## Approach

> **U:** Array may contain duplicates; return kth largest in sorted order (not kth distinct); 1 ≤ k ≤ nums.length; elements can be negative; static array (not streaming).
> **M:** "K largest in static array" → Min-heap size k (top = kth largest) O(n log k); alt: QuickSelect O(n) avg for follow-up
> **R:** nums=[3,2,1,5,6,4], k=2: process each — heap grows to k=2 then evicts min; final heap=[5,6] (min on top), peek=5 ✓ → 2nd largest is 5 ✓ · Edge: k=1 → running max ✓; all same → return that value ✓

**Min-heap of size k.** After processing all elements, top is the kth largest.

## Solution

```java
public int findKthLargest(int[] nums, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();
    for (int n : nums) {
        heap.offer(n);
        if (heap.size() > k) heap.poll();
    }
    return heap.peek();
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in a Stream | Easy | Streaming version — maintain heap dynamically as values arrive |
| K Closest Points to Origin | Medium | kth smallest by distance metric, same heap pattern |
| Top K Frequent Elements | Medium | Rank by frequency not raw value; bucket sort alternative |
| K Pairs with Smallest Sums | Medium | Heap over pairs from two sorted arrays |
| Wiggle Sort II | Medium | Related to median/partition — rearrange around median |
