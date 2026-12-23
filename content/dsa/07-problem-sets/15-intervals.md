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

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Insert Interval](../10-problems/insert-interval.md) | Medium |
| [Merge Intervals](../10-problems/merge-intervals.md) | Medium |
| [Non-Overlapping Intervals](../10-problems/non-overlapping-intervals.md) | Medium |
| [Meeting Rooms](../10-problems/meeting-rooms.md) | Easy |
| [Meeting Rooms II](../10-problems/meeting-rooms-ii.md) | Medium |
| [Minimum Interval to Include Each Query](../10-problems/minimum-interval-to-include-each-query.md) | Hard |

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
