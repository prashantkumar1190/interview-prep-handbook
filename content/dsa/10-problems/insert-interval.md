---
id: insert-interval
title: Insert Interval
slug: /dsa/problems/insert-interval
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - intervals
---

# Insert Interval

## Problem

Given a list of non-overlapping intervals sorted by start, and a new interval, insert the new interval and merge overlapping intervals. Return the resulting sorted, non-overlapping list.

## Approach

> **U:** Sorted non-overlapping intervals (by start); insert a new interval and merge if needed; newInterval may overlap zero or many existing intervals.
> **M:** "Insert interval into sorted list" → One-pass: collect non-overlapping before, merge overlapping, collect after (O(n))
> **R:** `[[1,3],[6,9]], new=[2,5]`: [1,3] overlaps→merge to [1,5]; [6,9] no overlap→keep → `[[1,5],[6,9]]` ✓ · Edge: empty intervals→`[[2,5]]` ✓

## Solution

```java
public int[][] insert(int[][] intervals, int[] newInterval) {
    List<int[]> result = new ArrayList<>();
    int i = 0, n = intervals.length;
    // Add all intervals before new interval
    while (i < n && intervals[i][1] < newInterval[0]) result.add(intervals[i++]);
    // Merge overlapping intervals
    while (i < n && intervals[i][0] <= newInterval[1]) {
        newInterval[0] = Math.min(newInterval[0], intervals[i][0]);
        newInterval[1] = Math.max(newInterval[1], intervals[i][1]);
        i++;
    }
    result.add(newInterval);
    // Add remaining intervals
    while (i < n) result.add(intervals[i++]);
    return result.toArray(new int[0][]);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Unsorted input — sort first, then same greedy merge |
| Data Stream as Disjoint Intervals | Hard | Insert one point at a time; maintain sorted disjoint list |
| Range Module | Hard | Add/remove/query ranges; similar one-pass merge/split |
| Interval List Intersections | Medium | Two pointer on two sorted lists to find overlaps |
