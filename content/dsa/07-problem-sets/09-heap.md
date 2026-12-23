---
id: dsa-problem-sets-heap
title: Heap / Priority Queue
slug: /dsa/problem-sets/heap
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Heap / Priority Queue

## Core Concept

A heap gives O(log n) insert/remove and O(1) peek at the min (min-heap) or max (max-heap).

**Java:**
```java
PriorityQueue<Integer> minHeap = new PriorityQueue<>();                      // default: min-heap
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder()); // max-heap
PriorityQueue<int[]> custom = new PriorityQueue<>((a, b) -> a[1] - b[1]);   // by second element
```

**Use a heap when:**
- You need repeated access to the smallest/largest element
- Streaming data — you need top-k as elements arrive

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Kth Largest Element in a Stream](../10-problems/kth-largest-element-in-a-stream.md) | Easy |
| [Last Stone Weight](../10-problems/last-stone-weight.md) | Easy |
| [K Closest Points to Origin](../10-problems/k-closest-points-to-origin.md) | Medium |
| [Kth Largest Element in an Array](../10-problems/kth-largest-element-in-an-array.md) | Medium |
| [Task Scheduler](../10-problems/task-scheduler.md) | Medium |
| [Design Twitter](../10-problems/design-twitter.md) | Medium |
| [Find Median from Data Stream](../10-problems/find-median-from-data-stream.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Kth Largest — min-heap vs sorting. When would you prefer sorting?"*
   → Heap (O(n log k)) beats sort (O(n log n)) when k << n. If k is close to n, sort is simpler. If the stream is infinite, heap is the only option — you can't sort an infinite sequence.

2. *"Two Heaps for Median — what if you need to delete elements too?"*
   → Use a "lazy deletion" approach: mark elements as deleted in a HashSet; when you peek/poll and see a deleted element, skip it. The size invariant needs adjustment too.

3. *"Task Scheduler — can you solve it with a math formula instead of simulation?"*
   → Yes. Find max frequency `f_max`. If only one task has max freq: `max(n, (f_max - 1) * (n + 1) + 1)`. General: `max(n, (f_max - 1) * (n + 1) + count_of_max_freq)`. O(1) after counting.

4. *"Design Twitter — how would you scale to millions of users?"*
   → Fan-out on write (push model for celebrities) vs fan-out on read (pull model — merge at query time). Twitter uses a hybrid. The problem tests basic heap merge, not system design.

5. *"Why is a heap O(log n) for insert/delete but O(n) for search?"*
   → Heap only guarantees the min/max at the top. No ordering elsewhere — finding an arbitrary element requires linear scan. That's why we pair it with a HashMap in problems like Median with deletion.

**Complexity reference:**

| Operation | Min-Heap | Sorted Array |
|---|---|---|
| Insert | O(log n) | O(n) shift |
| Get min | O(1) | O(1) |
| Delete min | O(log n) | O(1) amortized |
| Search | O(n) | O(log n) binary search |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| K Closest Points to Origin | Medium | Min-heap on distance (avoid sqrt: compare x²+y²) |
| Top K Frequent Words | Medium | Heap with custom comparator (frequency, then alpha) |
| Ugly Number II | Medium | Three pointers or min-heap to generate sequence |
| IPO (maximize capital) | Hard | Two heaps: max-heap on profit, min-heap on capital |
| Sliding Window Maximum | Hard | Monotonic deque (not heap) for O(n) |

---

## Pattern Recognition

```
"Kth largest/smallest"             → Min-heap size k (or max-heap)
"Running median"                   → Two heaps (lower max-heap + upper min-heap)
"Merge k sorted sequences"         → Min-heap with (value, sequence_index)
"Most frequent tasks / cooldown"   → Max-heap + cooldown queue
"Shortest path with weights"       → Dijkstra min-heap
"Sliding window max"               → Monotonic deque (not heap!)
```
