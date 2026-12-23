---
id: kth-largest-element-in-a-stream
title: Kth Largest Element in a Stream
slug: /dsa/problems/kth-largest-element-in-a-stream
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - heap
---

# Kth Largest Element in a Stream

## Problem

Design a class that finds the kth largest element in a data stream. Implement KthLargest(int k, int[] nums) initialized with nums, and add(int val) which appends val and returns the kth largest element currently in the stream.

## Approach

> **U:** k fixed at construction; stream may include duplicates; `add()` returns kth largest after each call; problem guarantees enough elements exist (init nums + future adds ≥ k before first peek).
> **M:** "K largest, streaming" → Min-heap of size k; top = kth largest (O(log k) per add)
> **R:** k=3, init=[4,5,8]: heap=[4,5,8]; add(2)→offer 2, size=4>3, poll min=2, heap=[4,5,8], return 4 ✓; add(10)→offer 10, poll 4, heap=[5,8,10], return 5 ✓ · Edge: all same values k=2, [3,3] → add(2)→2 evicted, return 3 ✓

**Maintain a min-heap of size k.** The top is the kth largest.

## Solution

```java
class KthLargest {
    private PriorityQueue<Integer> heap;
    private int k;

    public KthLargest(int k, int[] nums) {
        this.k = k;
        heap = new PriorityQueue<>();
        for (int n : nums) add(n);
    }

    public int add(int val) {
        heap.offer(val);
        if (heap.size() > k) heap.poll();
        return heap.peek();
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Static array — min-heap size k or QuickSelect, no streaming |
| Find Median from Data Stream | Hard | Median not kth — requires two balanced heaps |
| Top K Frequent Elements | Medium | Rank by frequency not raw value; bucket sort alternative |
| Sliding Window Median | Hard | kth stat across a sliding window — must handle eviction |
| K Closest Points to Origin | Medium | Same heap pattern, different comparator (distance not value) |
