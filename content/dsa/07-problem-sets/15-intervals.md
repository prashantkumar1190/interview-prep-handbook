---
id: dsa-problem-sets-intervals
title: Intervals
slug: /dsa/problem-sets/intervals
track: dsa
prerequisites: []
minutes: 11
tags: []
---

# Intervals

## Core Concept

Interval problems involve ranges `[start, end]`. Sorting by start time is almost always the first step.

**Common patterns:**
- **Merge overlapping:** Sort by start, merge when `curr.start <= prev.end`
- **Minimum rooms / count overlapping:** Sort starts and ends separately, two-pointer approach
- **Non-overlapping (greedy):** Sort by end time, greedily keep earliest-ending intervals

---

## Insert Interval

> **U:** Sorted non-overlapping intervals (by start); insert a new interval and merge if needed; newInterval may overlap zero or many existing intervals.
> **M:** "Insert interval into sorted list" → One-pass: collect non-overlapping before, merge overlapping, collect after (O(n))
> **R:** `[[1,3],[6,9]], new=[2,5]`: [1,3] overlaps→merge to [1,5]; [6,9] no overlap→keep → `[[1,5],[6,9]]` ✓ · Edge: empty intervals→`[[2,5]]` ✓

**Problem:** Given a list of non-overlapping intervals sorted by start, and a new interval, insert the new interval and merge overlapping intervals. Return the resulting sorted, non-overlapping list.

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Unsorted input — sort first, then same greedy merge |
| Data Stream as Disjoint Intervals | Hard | Insert one point at a time; maintain sorted disjoint list |
| Range Module | Hard | Add/remove/query ranges; similar one-pass merge/split |
| Interval List Intersections | Medium | Two pointer on two sorted lists to find overlaps |

---

## Merge Intervals

> **U:** Array of intervals (possibly unsorted, may overlap); merge all overlapping; touching intervals [1,4],[4,5] should merge; return result.
> **M:** "Merge overlapping intervals" → Sort by start, then greedy merge: extend last interval's end when overlap detected
> **R:** `[[1,3],[2,6],[8,10],[15,18]]`: [1,3]+[2,6]→[1,6]; [1,6]+[8,10]→no overlap; → `[[1,6],[8,10],[15,18]]` ✓ · Edge: `[[1,4],[4,5]]`→`[[1,5]]` (touching counts as overlap) ✓

**Problem:** Given an array of intervals, merge all overlapping intervals and return an array of non-overlapping intervals that cover all the input intervals. Two touching intervals [1,4] and [4,5] should merge to [1,5].

**Sort by start, merge when current start ≤ last merged end.**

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Insert Interval | Medium | Input already sorted; one-pass merge without re-sorting |
| Non-Overlapping Intervals | Medium | Count removals to make non-overlapping — sort by end |
| Employee Free Time | Hard | Merge across multiple sorted employee schedules |
| Meeting Rooms II | Medium | Min rooms = max simultaneous overlaps, not merged count |

---

## Non-Overlapping Intervals

> **U:** Return min number of intervals to remove so none overlap; intervals touching at a single point are non-overlapping; at least one interval.
> **M:** "Maximize non-overlapping intervals kept (greedy)" → Sort by end time; keep interval with earliest end; count removals
> **R:** `[[1,2],[2,3],[3,4],[1,3]]`: sort by end: [1,2],[2,3],[1,3],[3,4]; keep [1,2], skip [1,3](overlaps [1,2]), keep [2,3], keep [3,4] → remove `1` ✓ · Edge: no overlaps→0 ✓

**Problem:** Given an array of intervals, return the minimum number of intervals you need to remove to make the rest non-overlapping.

**Greedy:** Sort by end time. Keep the interval that ends earliest to maximize remaining space.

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Merge instead of removing — sort by start |
| Meeting Rooms II | Medium | Count max overlap instead of minimizing removal |
| Minimum Number of Arrows to Burst Balloons | Medium | Same greedy: sort by end, one arrow per group |
| Job Scheduling | Hard | Weighted interval scheduling — DP with binary search |

---

## Meeting Rooms (Can Attend All)

> **U:** Array of [start, end] meeting intervals; return true if one person can attend all meetings without any overlap; empty input→true.
> **M:** "Interval overlap detection" → Sort by start; check if any intervals[i].start < intervals[i-1].end
> **R:** `[[0,30],[5,10],[15,20]]`: sort=same; 5 < 30→conflict → `false` ✓ · Edge: empty→true; single meeting→true ✓

**Problem:** Given an array of meeting time intervals [start, end], determine if a person could attend all meetings. Two meetings cannot overlap (a meeting that ends at the same time another starts is considered non-overlapping).

```java
public boolean canAttendMeetings(int[][] intervals) {
    Arrays.sort(intervals, (a, b) -> a[0] - b[0]);
    for (int i = 1; i < intervals.length; i++)
        if (intervals[i][0] < intervals[i-1][1]) return false;
    return true;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Meeting Rooms II | Medium | How many rooms needed? — count peak simultaneous meetings |
| Non-Overlapping Intervals | Medium | How many to remove to make non-overlapping? |
| My Calendar I | Medium | Online version — insert meetings one by one, reject conflicts |
| Merge Intervals | Medium | Merge all overlapping, return consolidated list |

---

## Meeting Rooms II (Min Rooms Needed)

> **U:** Return minimum number of rooms needed to hold all meetings simultaneously; intervals may overlap arbitrarily; at least one meeting.
> **M:** "Min groups / rooms needed" → Sort starts and ends separately; two-pointer: if next start < earliest end, need a new room
> **R:** `[[0,30],[5,10],[15,20]]`: starts=[0,5,15], ends=[10,20,30]; s=0<e=10→rooms=1; s=5<e=10→rooms=2; s=15>e=10→endPtr++, rooms stays 2 → `2` ✓

**Problem:** Given an array of meeting time intervals, return the minimum number of conference rooms required so all meetings can run simultaneously.

**Two pointers on sorted starts and ends.** A new room is needed only if no room frees up in time.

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Meeting Rooms I | Easy | Boolean: can one person attend all? Sort + check adjacent |
| Car Pooling | Medium | Same events-sweep: +passengers at start, -at end |
| My Calendar III | Hard | Count max k concurrent events — online version |
| Minimum Platforms | Medium | Train scheduling — same two-sorted-arrays pattern |

---

## Minimum Interval to Include Each Query (Hard)

> **U:** Intervals [l,r] and queries; for each query find smallest interval containing it (by length r-l+1); return -1 if none; queries are offline (can sort them).
> **M:** "Offline interval queries" → Sort queries + intervals; sweep queries ascending; min-heap by size; add active intervals, remove expired
> **R:** `intervals=[[1,4],[2,4],[3,6],[4,4]], queries=[2,3,4,5]`: q=2→heap has `[1,4](4),[2,4](3)`; min size=3; q=4→add `[4,4](1)`; min=1 → answers `[3,3,1,4]` ✓

**Problem:** You are given a 2D array of intervals and an array of queries. For each query, return the size (end − start + 1) of the smallest interval that contains the query point. If no interval contains the query, return -1.

**For each query, find the smallest interval containing it.**

**Approach:** Sort intervals by size (smallest first). For each sorted query, add all intervals starting ≤ query to a min-heap by end. Remove expired intervals (end < query). Heap top is the answer.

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

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Interval List Intersections | Medium | Two pointer on sorted lists — find intersecting pairs |
| Count of Range Sum | Hard | Offline queries on prefix sums — merge sort or BIT |
| My Calendar II | Medium | Online booking with at most 2 overlaps |
| Rectangle Area II | Hard | Coordinate compression + sweep line for area union |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Merge Intervals — what if intervals come in as a stream, one at a time?"*
   → Maintain a sorted structure (TreeMap on start). On each insert, merge with adjacent intervals. TreeMap's `floorKey`/`ceilingKey` let you find neighbors in O(log n). Total: O(n log n) for n insertions.

2. *"Non-Overlapping Intervals — why sort by END time (not start time)?"*
   → Greedy correctness: keeping the interval that ends earliest leaves the most room for future intervals. If you sort by start, greedy fails — a long interval starting early but ending late blocks more future intervals than a short one.

3. *"Meeting Rooms II — are there other approaches besides two sorted arrays?"*
   → Heap: sort by start, use min-heap of end times. For each meeting: if `start >= heap.peek()`, pop the earliest-ending room (recycle), else add a room. Same O(n log n).

4. *"Minimum Interval to Include Query — why sort both queries and intervals?"*
   → Offline processing: sort queries ascending. As we advance through queries, we add new intervals that have started (start ≤ query) and remove expired ones (end < query). The min-heap always contains active intervals.

5. *"Insert Interval — do you need to re-sort after insertion?"*
   → No. The key insight is that the input is already sorted. You just need one pass: copy pre-overlap intervals, merge overlapping ones into one, then copy post-overlap intervals. O(n) time.

**Interval algorithm selector:**

| Problem Type | Algorithm | Time |
|---|---|---|
| Merge overlapping intervals | Sort by start, greedy merge | O(n log n) |
| Minimum rooms needed | Sort starts + ends, two pointers | O(n log n) |
| Remove min to make non-overlapping | Sort by END, greedy skip | O(n log n) |
| Offline interval queries | Sort queries + intervals, heap | O((n+q) log n) |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Meeting Rooms I (can attend all?) | Easy | Check if any two intervals overlap after sorting |
| Employee Free Time | Hard | Merge across multiple sorted lists |
| Interval List Intersections | Medium | Two pointer on two sorted interval lists |
| Car Pooling | Medium | Events-based: +passengers at start, -at end |
| Remove Covered Intervals | Medium | Sort by start, secondary sort by end desc |

---

## Pattern Recognition

```
"Merge overlapping intervals"           → Sort by start, extend max-end
"Count overlapping at a point"          → Sort starts + ends (like events sweep)
"Min groups / rooms needed"             → Sweep line or sort starts+ends
"Keep max non-overlapping intervals"    → Sort by END, greedy (earliest end first)
"Insert interval into sorted list"      → One-pass: skip, merge, copy
"Query interval containing a point"     → Sort intervals + queries offline, heap
```
