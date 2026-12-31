---
id: meeting-rooms-ii
title: Meeting Rooms II
slug: /dsa/problems/meeting-rooms-ii
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - intervals
---

# Meeting Rooms II

## Problem

Given an array of meeting time intervals, return the minimum number of conference rooms required so all meetings can run simultaneously.

## Approach

> **U:** Return minimum number of rooms needed to hold all meetings simultaneously; intervals may overlap arbitrarily; at least one meeting.
> **M:** "Min groups / rooms needed" → Sort starts and ends separately; two-pointer: if next start < earliest end, need a new room
> **R:** `[[0,30],[5,10],[15,20]]`: starts=[0,5,15], ends=[10,20,30]; s=0<e=10→rooms=1; s=5<e=10→rooms=2; s=15>e=10→endPtr++, rooms stays 2 → `2` ✓

**Two pointers on sorted starts and ends.** A new room is needed only if no room frees up in time.

## Solution

```java
public int minMeetingRooms(int[][] intervals) {
    int n = intervals.length;
    int[] starts = new int[n], ends = new int[n];
    for (int i = 0; i < n; i++) { starts[i] = intervals[i][0]; ends[i] = intervals[i][1]; }
    Arrays.sort(starts); Arrays.sort(ends);
    int rooms = 0, endPtr = 0;
    for (int s : starts) {
        if (s < ends[endPtr]) rooms++;
        else endPtr++;
    }
    return rooms;
}
```

**Why it works:** The number of ongoing meetings at any point = starts processed - ends processed. We track the peak.

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Meeting Rooms I | Easy | Boolean: can one person attend all? Sort + check adjacent |
| Car Pooling | Medium | Same events-sweep: +passengers at start, -at end |
| My Calendar III | Hard | Count max k concurrent events — online version |
| Minimum Platforms | Medium | Train scheduling — same two-sorted-arrays pattern |
