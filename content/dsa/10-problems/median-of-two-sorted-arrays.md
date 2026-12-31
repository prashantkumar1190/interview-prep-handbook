---
id: median-of-two-sorted-arrays
title: Median of Two Sorted Arrays
slug: /dsa/problems/median-of-two-sorted-arrays
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - binary-search
---

# Median of Two Sorted Arrays

## Problem

Given two sorted arrays of sizes m and n, return the median of the combined sorted array in O(log min(m,n)) time — without merging them.

## Approach

> **U:** Two sorted arrays of possibly different sizes; return exact median as double; can't merge then find (must be O(log min(m,n))); empty arrays handled via sentinel values.
> **M:** "Find kth element across two sorted arrays without merging" → Binary search partition on smaller array such that `max(left) ≤ min(right)` across both (O(log min(m,n)))
> **R:** nums1=[1,3], nums2=[2]: total=3, half=1; partition nums1 at i=0→maxL1=MIN,minR1=1; j=0→maxL2=MIN,minR2=2; adjust; i=1→maxL1=1,minR1=3; j=-1→maxL2=MIN,minR2=2; maxL1≤minR2 and maxL2≤minR1; odd total → min(3,2)=`2.0` ✓

Binary search on partition in the smaller array to find the split where left half ≤ right half.

## Complexity

O(log min(m,n)) time, O(1) space.

## Solution

```java
public double findMedianSortedArrays(int[] nums1, int[] nums2) {
    if (nums1.length > nums2.length) return findMedianSortedArrays(nums2, nums1);
    int m = nums1.length, n = nums2.length, half = (m + n) / 2;
    int l = 0, r = m - 1;
    while (true) {
        int i = l + (r - l) / 2;
        int j = half - i - 2;
        int maxL1 = (i >= 0) ? nums1[i] : Integer.MIN_VALUE;
        int minR1 = (i + 1 < m) ? nums1[i + 1] : Integer.MAX_VALUE;
        int maxL2 = (j >= 0) ? nums2[j] : Integer.MIN_VALUE;
        int minR2 = (j + 1 < n) ? nums2[j + 1] : Integer.MAX_VALUE;
        if (maxL1 <= minR2 && maxL2 <= minR1) {
            if ((m + n) % 2 == 1) return Math.min(minR1, minR2);
            return (Math.max(maxL1, maxL2) + Math.min(minR1, minR2)) / 2.0;
        } else if (maxL1 > minR2) r = i - 1;
        else l = i + 1;
    }
}
```

**Mental model:** The median partitions both arrays so every element on the left ≤ every element on the right.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Smallest Element in a Sorted Matrix | Medium | 2D version — heap or binary search on value range |
| Find K-th Smallest Pair Distance | Hard | Binary search on answer (the distance value itself) |
| Merge Two Sorted Arrays | Easy | O(m+n) brute force baseline — median trivially found after merge |
