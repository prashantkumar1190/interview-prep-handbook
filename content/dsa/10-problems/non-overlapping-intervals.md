---
id: non-overlapping-intervals
title: Non-Overlapping Intervals
slug: /dsa/problems/non-overlapping-intervals
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - intervals
---

# Non-Overlapping Intervals

## Problem

Given an array of intervals, return the minimum number of intervals you need to remove to make the rest non-overlapping.

## Approach

> **U:** Return min number of intervals to remove so none overlap; intervals touching at a single point are non-overlapping; at least one interval.
> **M:** "Maximize non-overlapping intervals kept (greedy)" → Sort by end time; keep interval with earliest end; count removals
> **R:** `[[1,2],[2,3],[3,4],[1,3]]`: sort by end: [1,2],[2,3],[1,3],[3,4]; keep [1,2], skip [1,3](overlaps [1,2]), keep [2,3], keep [3,4] → remove `1` ✓ · Edge: no overlaps→0 ✓

**Greedy:** Sort by end time. Keep the interval that ends earliest to maximize remaining space.

## Solution

```java
public int eraseOverlapIntervals(int[][] intervals) {
    Arrays.sort(intervals, (a, b) -> a[1] - b[1]);
    int removed = 0, lastEnd = intervals[0][1];
    for (int i = 1; i < intervals.length; i++) {
        if (intervals[i][0] < lastEnd) removed++;
        else lastEnd = intervals[i][1];
    }
    return removed;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Merge instead of removing — sort by start |
| Meeting Rooms II | Medium | Count max overlap instead of minimizing removal |
| Minimum Number of Arrows to Burst Balloons | Medium | Same greedy: sort by end, one arrow per group |
| Job Scheduling | Hard | Weighted interval scheduling — DP with binary search |
