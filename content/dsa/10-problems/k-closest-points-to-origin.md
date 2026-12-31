---
id: k-closest-points-to-origin
title: K Closest Points to Origin
slug: /dsa/problems/k-closest-points-to-origin
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - heap
---

# K Closest Points to Origin

## Problem

Given an array of 2D points and an integer k, return the k points closest to the origin (0, 0) by Euclidean distance. You may return the answer in any order.

## Approach

> **U:** Points are 2D coordinates; "closest" = Euclidean distance from (0,0); return any k closest (order doesn't matter); k ≤ points.length; don't need actual distance (compare x²+y²).
> **M:** "K smallest by computed metric" → Min-heap by x²+y², poll k times O(n log n); alt: max-heap size k O(n log k) if k << n
> **R:** points=[[1,3],[-2,2]], k=1: dist²(1,3)=10, dist²(-2,2)=8; min-heap by dist²: top=[-2,2]; poll 1 → [[-2,2]] ✓ · Edge: all equidistant → return any k valid ✓; k=points.length → return all ✓

**Min-heap by distance.** Poll k times. Alternative: max-heap of size k.

## Solution

```java
public int[][] kClosest(int[][] points, int k) {
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) ->
        (a[0]*a[0] + a[1]*a[1]) - (b[0]*b[0] + b[1]*b[1]));
    for (int[] p : points) heap.offer(p);
    int[][] result = new int[k][2];
    for (int i = 0; i < k; i++) result[i] = heap.poll();
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Same heap pattern — rank by value not Euclidean distance |
| Find K Closest Elements | Medium | 1D sorted array — binary search + sliding window, no heap |
| Top K Frequent Elements | Medium | Min-heap by frequency; bucket sort alternative |
| Merge K Sorted Lists | Hard | Different heap use — merge streams rather than rank by metric |
| K Pairs with Smallest Sums | Medium | Heap over index pairs from two sorted arrays |
