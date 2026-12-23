---
id: merge-intervals
title: Merge Intervals
slug: /dsa/problems/merge-intervals
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - intervals
---

# Merge Intervals

## Problem

Given an array of intervals, merge all overlapping intervals and return an array of non-overlapping intervals that cover all the input intervals. Two touching intervals [1,4] and [4,5] should merge to [1,5].

## Approach

> **U:** Array of intervals (possibly unsorted, may overlap); merge all overlapping; touching intervals [1,4],[4,5] should merge; return result.
> **M:** "Merge overlapping intervals" → Sort by start, then greedy merge: extend last interval's end when overlap detected
> **R:** `[[1,3],[2,6],[8,10],[15,18]]`: [1,3]+[2,6]→[1,6]; [1,6]+[8,10]→no overlap; → `[[1,6],[8,10],[15,18]]` ✓ · Edge: `[[1,4],[4,5]]`→`[[1,5]]` (touching counts as overlap) ✓

**Sort by start, merge when current start ≤ last merged end.**

## Solution

```java
public int[][] merge(int[][] intervals) {
    Arrays.sort(intervals, (a, b) -> a[0] - b[0]);
    List<int[]> merged = new ArrayList<>();
    merged.add(intervals[0]);
    for (int i = 1; i < intervals.length; i++) {
        int[] last = merged.get(merged.size() - 1);
        if (intervals[i][0] <= last[1]) last[1] = Math.max(last[1], intervals[i][1]);
        else merged.add(intervals[i]);
    }
    return merged.toArray(new int[0][]);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Insert Interval | Medium | Input already sorted; one-pass merge without re-sorting |
| Non-Overlapping Intervals | Medium | Count removals to make non-overlapping — sort by end |
| Employee Free Time | Hard | Merge across multiple sorted employee schedules |
| Meeting Rooms II | Medium | Min rooms = max simultaneous overlaps, not merged count |
