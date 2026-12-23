---
id: sliding-window-maximum
title: Sliding Window Maximum
slug: /dsa/problems/sliding-window-maximum
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - sliding-window
---

# Sliding Window Maximum

## Problem

Given an array and window size k, return an array of the maximum value in each sliding window of size k.

## Approach

> **U:** Array of ints (can be negative); k guaranteed ≤ n; return int array of max of each window; output size is n-k+1.
> **M:** "Maintain decreasing candidates" → Monotonic deque storing indices in decreasing value order; front = current max (O(n))
> **R:** Trace `[1,3,-1,-3,5,3,6,7], k=3`: add 1(dq=[0]); add 3→pop 1 dq=[1]; add -1 dq=[1,2]; i≥k: result[0]=nums[1]=3; add -3 dq=[1,2,3]; result[1]=3; add 5→pop all dq=[4]; result[2]=5; ... → `[3,3,5,5,6,7]` ✓ · Edge: `[1], k=1` → `[1]` ✓

Monotonic deque — maintain indices in decreasing value order. Front always holds the max.

## Complexity

O(n) time, O(k) space for the deque.

## Solution

```java
public int[] maxSlidingWindow(int[] nums, int k) {
    int n = nums.length;
    int[] result = new int[n - k + 1];
    Deque<Integer> dq = new ArrayDeque<>();  // indices, decreasing values
    for (int i = 0; i < n; i++) {
        // Remove elements outside window
        while (!dq.isEmpty() && dq.peekFirst() < i - k + 1) dq.pollFirst();
        // Maintain decreasing order
        while (!dq.isEmpty() && nums[dq.peekLast()] < nums[i]) dq.pollLast();
        dq.offerLast(i);
        if (i >= k - 1) result[i - k + 1] = nums[dq.peekFirst()];
    }
    return result;
}
```

**Why deque:** O(n) total — each element added and removed at most once. Front = max of current window.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sliding Window Minimum | Easy variant | Same deque but ascending order; front = current min |
| Longest Continuous Subarray With Absolute Diff ≤ Limit | Medium | Two deques (max and min); shrink when max - min > limit |
| Jump Game VI | Medium | Sliding window DP with deque for optimal previous step |
| Constrained Subsequence Sum | Hard | Deque-based DP optimization for maximum sum subsequence |
| Maximum Sum of Subarray of Size K | Easy | Simpler fixed window sum without deque |
