---
id: meeting-rooms
title: Meeting Rooms
slug: /dsa/problems/meeting-rooms
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - intervals
---

# Meeting Rooms

## Problem

Given an array of meeting time intervals [start, end], determine if a person could attend all meetings. Two meetings cannot overlap (a meeting that ends at the same time another starts is considered non-overlapping).

## Approach

> **U:** Array of [start, end] meeting intervals; return true if one person can attend all meetings without any overlap; empty input→true.
> **M:** "Interval overlap detection" → Sort by start; check if any intervals[i].start < intervals[i-1].end
> **R:** `[[0,30],[5,10],[15,20]]`: sort=same; 5 < 30→conflict → `false` ✓ · Edge: empty→true; single meeting→true ✓

## Solution

```java
public boolean canAttendMeetings(int[][] intervals) {
    Arrays.sort(intervals, (a, b) -> a[0] - b[0]);
    for (int i = 1; i < intervals.length; i++)
        if (intervals[i][0] < intervals[i-1][1]) return false;
    return true;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Meeting Rooms II | Medium | How many rooms needed? — count peak simultaneous meetings |
| Non-Overlapping Intervals | Medium | How many to remove to make non-overlapping? |
| My Calendar I | Medium | Online version — insert meetings one by one, reject conflicts |
| Merge Intervals | Medium | Merge all overlapping, return consolidated list |
