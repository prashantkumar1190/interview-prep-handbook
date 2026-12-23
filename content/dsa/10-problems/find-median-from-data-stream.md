---
id: find-median-from-data-stream
title: Find Median from Data Stream
slug: /dsa/problems/find-median-from-data-stream
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - heap
---

# Find Median from Data Stream

## Problem

Implement a MedianFinder class that supports addNum(int num) to add a number from the data stream, and findMedian() which returns the median of all current elements. If even count, return the average of the two middle values.

## Approach

> **U:** Integers arrive one at a time; findMedian() can be called at any point; median is exact (double if even count, int if odd); numbers can be negative; no constraints on value range.
> **M:** "Running median" → Two heaps: max-heap (lower half) + min-heap (upper half), balanced so |lower| - |upper| ≤ 1 (O(log n) add, O(1) median)
> **R:** add(1): lower=[1], upper=[]; add(2): push 2→upper=[2], lower=[1]; add(3): push 3 to lower=[3,1], move top 3 to upper=[2,3], rebalance move 2 back → lower=[2,1], upper=[3]; findMedian()→lower.peek()=2 ✓ · Edge: even count → average of both tops ✓; all same → median = that value ✓

**Two heaps:** max-heap for the lower half, min-heap for the upper half. Keep them balanced within size 1.

## Solution

```java
class MedianFinder {
    private PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
    private PriorityQueue<Integer> upper = new PriorityQueue<>();

    public void addNum(int num) {
        lower.offer(num);
        upper.offer(lower.poll());
        if (upper.size() > lower.size()) lower.offer(upper.poll());
    }

    public double findMedian() {
        if (lower.size() > upper.size()) return lower.peek();
        return (lower.peek() + upper.peek()) / 2.0;
    }
}
```

**Invariant:** `lower.size() == upper.size()` or `lower.size() == upper.size() + 1`. Median is `lower.peek()` or average of both tops.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sliding Window Median | Hard | Same two-heap idea but values enter and leave a window |
| IPO (maximize capital) | Hard | Also uses two heaps for greedy selection with constraints |
| Kth Largest Element in a Stream | Easy | Kth not median — single min-heap sufficient |
| Data Stream as Disjoint Intervals | Hard | Real-time ordered data structure, different invariant |
| Find Median from Data Stream (delete variant) | Hard | Add lazy deletion with a HashSet to handle removals |
