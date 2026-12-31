---
id: largest-rectangle-in-histogram
title: Largest Rectangle in Histogram
slug: /dsa/problems/largest-rectangle-in-histogram
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - stack
---

# Largest Rectangle in Histogram

## Problem

Given an array of bar heights (each width 1), find the area of the largest rectangle that can be formed using contiguous bars in the histogram.

## Approach

> **U:** Array of non-negative bar heights; return max rectangle area; all bars width=1; heights[i] ≥ 0; can include 0-height bars.
> **M:** "Nearest smaller element on both sides determines rectangle width" → Monotonic increasing stack of [startIndex, height]; calculate area on pop (O(n))
> **R:** Trace `[2,1,5,6,2,3]`: push [0,2]; i=1,1<2 pop→area=2×1=2,push [0,1]; i=2 push [2,5]; i=3 push [3,6]; i=4,2<6 pop→area=6×1=6,2<5 pop→area=5×2=10,push [2,2]; i=5 push [5,3]; end: 3×1=3,2×4=8,1×6=6 → max=`10` ✓

Monotonic increasing stack. When a shorter bar is found, calculate rectangle area for all taller bars in the stack.

## Complexity

O(n) time — each bar pushed and popped at most once. O(n) space for the stack.

## Solution

```java
public int largestRectangleArea(int[] heights) {
    Deque<int[]> stack = new ArrayDeque<>();  // [index, height]
    int maxArea = 0;
    for (int i = 0; i < heights.length; i++) {
        int start = i;
        while (!stack.isEmpty() && stack.peek()[1] > heights[i]) {
            int[] top = stack.pop();
            maxArea = Math.max(maxArea, top[1] * (i - top[0]));
            start = top[0];  // new bar can extend back to where taller bar started
        }
        stack.push(new int[]{start, heights[i]});
    }
    for (int[] entry : stack) {
        maxArea = Math.max(maxArea, entry[1] * (heights.length - entry[0]));
    }
    return maxArea;
}
```

**Key insight:** A bar's maximum width extends as far left as it can before hitting a shorter bar.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Maximal Rectangle | Hard | Extend to 2D grid — apply histogram logic row by row |
| Trapping Rain Water | Hard | Water trapped between walls — different monotonic stack logic |
| Sum of Subarray Minimums | Medium | Sum all subarray minimums — same nearest-smaller-element idea |
| Container With Most Water | Medium | Two-pointer greedy, not monotonic stack |
