---
id: minimum-interval-to-include-each-query
title: Minimum Interval to Include Each Query
slug: /dsa/problems/minimum-interval-to-include-each-query
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - intervals
---

# Minimum Interval to Include Each Query

## Problem

You are given a 2D array of intervals and an array of queries. For each query, return the size (end − start + 1) of the smallest interval that contains the query point. If no interval contains the query, return -1.

## Approach

> **U:** Intervals [l,r] and queries; for each query find smallest interval containing it (by length r-l+1); return -1 if none; queries are offline (can sort them).
> **M:** "Offline interval queries" → Sort queries + intervals; sweep queries ascending; min-heap by size; add active intervals, remove expired
> **R:** `intervals=[[1,4],[2,4],[3,6],[4,4]], queries=[2,3,4,5]`: q=2→heap has `[1,4](4),[2,4](3)`; min size=3; q=4→add `[4,4](1)`; min=1 → answers `[3,3,1,4]` ✓

**For each query, find the smallest interval containing it.**

Sort intervals by size (smallest first). For each sorted query, add all intervals starting ≤ query to a min-heap by end. Remove expired intervals (end < query). Heap top is the answer.

## Solution

```java
public int[] minInterval(int[][] intervals, int[] queries) {
    Arrays.sort(intervals, (a, b) -> (a[1]-a[0]) - (b[1]-b[0]));  // sort by size
    int[] sortedQueries = queries.clone();
    Arrays.sort(sortedQueries);

    Map<Integer, Integer> answerMap = new HashMap<>();
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> (a[1]-a[0]) - (b[1]-b[0]));
    int i = 0;
    for (int q : sortedQueries) {
        while (i < intervals.length && intervals[i][0] <= q) {
            heap.offer(intervals[i++]);
        }
        while (!heap.isEmpty() && heap.peek()[1] < q) heap.poll();
        answerMap.put(q, heap.isEmpty() ? -1 : (heap.peek()[1] - heap.peek()[0] + 1));
    }

    int[] result = new int[queries.length];
    for (int j = 0; j < queries.length; j++) result[j] = answerMap.get(queries[j]);
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Interval List Intersections | Medium | Two pointer on sorted lists — find intersecting pairs |
| Count of Range Sum | Hard | Offline queries on prefix sums — merge sort or BIT |
| My Calendar II | Medium | Online booking with at most 2 overlaps |
| Rectangle Area II | Hard | Coordinate compression + sweep line for area union |
