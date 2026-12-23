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

## Kth Largest Element in a Stream

> **U:** k fixed at construction; stream may include duplicates; `add()` returns kth largest after each call; problem guarantees enough elements exist (init nums + future adds ≥ k before first peek).
> **M:** "K largest, streaming" → Min-heap of size k; top = kth largest (O(log k) per add)
> **R:** k=3, init=[4,5,8]: heap=[4,5,8]; add(2)→offer 2, size=4>3, poll min=2, heap=[4,5,8], return 4 ✓; add(10)→offer 10, poll 4, heap=[5,8,10], return 5 ✓ · Edge: all same values k=2, [3,3] → add(2)→2 evicted, return 3 ✓

**Problem:** Design a class that finds the kth largest element in a data stream. Implement KthLargest(int k, int[] nums) initialized with nums, and add(int val) which appends val and returns the kth largest element currently in the stream.

**Maintain a min-heap of size k.** The top is the kth largest.

```java
class KthLargest {
    private PriorityQueue<Integer> heap;
    private int k;

    public KthLargest(int k, int[] nums) {
        this.k = k;
        heap = new PriorityQueue<>();
        for (int n : nums) add(n);
    }

    public int add(int val) {
        heap.offer(val);
        if (heap.size() > k) heap.poll();
        return heap.peek();
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Static array — min-heap size k or QuickSelect, no streaming |
| Find Median from Data Stream | Hard | Median not kth — requires two balanced heaps |
| Top K Frequent Elements | Medium | Rank by frequency not raw value; bucket sort alternative |
| Sliding Window Median | Hard | kth stat across a sliding window — must handle eviction |
| K Closest Points to Origin | Medium | Same heap pattern, different comparator (distance not value) |

---

## Last Stone Weight

> **U:** All weights are positive integers; smash two heaviest; if equal both destroyed, if unequal difference pushed back; return weight of last stone (0 if none remain).
> **M:** "Repeated max access" → Max-heap (always need two heaviest) O(n log n)
> **R:** [2,7,4,1,8,1]: pop 8,7→diff=1 push 1; pop 4,2→diff=2 push 2; pop 2,1→diff=1 push 1; pop 1,1→equal nothing pushed; heap=[1], return 1 ✓ · Edge: `[1]` → 1 ✓; `[2,2]` → both destroyed, return 0 ✓

**Problem:** Given an array of stone weights, repeatedly smash the two heaviest together. If equal both are destroyed; if unequal the difference is put back. Return the weight of the last stone, or 0 if none remain.

**Use max-heap.** Repeatedly take two heaviest; if unequal, push difference back.

```java
public int lastStoneWeight(int[] stones) {
    PriorityQueue<Integer> heap = new PriorityQueue<>(Collections.reverseOrder());
    for (int s : stones) heap.offer(s);
    while (heap.size() > 1) {
        int a = heap.poll(), b = heap.poll();
        if (a != b) heap.offer(a - b);
    }
    return heap.isEmpty() ? 0 : heap.poll();
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | General k-th — heap size k not always popping the top |
| Minimum Cost to Connect Sticks | Medium | Same pattern — repeatedly merge two smallest (min-heap) |
| Reorganize String | Medium | Max-heap to greedily pick most-frequent character |
| Task Scheduler | Medium | Also uses max-heap for greedy scheduling with cooldown |
| Stone Game | Medium | DP game-theory variant — optimal play, not simulation |

---

## K Closest Points to Origin

> **U:** Points are 2D coordinates; "closest" = Euclidean distance from (0,0); return any k closest (order doesn't matter); k ≤ points.length; don't need actual distance (compare x²+y²).
> **M:** "K smallest by computed metric" → Min-heap by x²+y², poll k times O(n log n); alt: max-heap size k O(n log k) if k << n
> **R:** points=[[1,3],[-2,2]], k=1: dist²(1,3)=10, dist²(-2,2)=8; min-heap by dist²: top=[-2,2]; poll 1 → [[-2,2]] ✓ · Edge: all equidistant → return any k valid ✓; k=points.length → return all ✓

**Problem:** Given an array of 2D points and an integer k, return the k points closest to the origin (0, 0) by Euclidean distance. You may return the answer in any order.

**Min-heap by distance.** Poll k times. Alternative: max-heap of size k.

```java
public int[][] kClosest(int[][] points, int k) {
    PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) ->
        (a[0]*a[0] + a[1]*a[1]) - (b[0]*b[0] + b[1]*b[1]));
    for (int[] p : points) heap.offer(p);
    int[][] result = new int[k][2];
    for (int i = 0; i < k; i++) result[i] = heap.poll();
    return result;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Same heap pattern — rank by value not Euclidean distance |
| Find K Closest Elements | Medium | 1D sorted array — binary search + sliding window, no heap |
| Top K Frequent Elements | Medium | Min-heap by frequency; bucket sort alternative |
| Merge K Sorted Lists | Hard | Different heap use — merge streams rather than rank by metric |
| K Pairs with Smallest Sums | Medium | Heap over index pairs from two sorted arrays |

---

## Kth Largest Element in an Array

> **U:** Array may contain duplicates; return kth largest in sorted order (not kth distinct); 1 ≤ k ≤ nums.length; elements can be negative; static array (not streaming).
> **M:** "K largest in static array" → Min-heap size k (top = kth largest) O(n log k); alt: QuickSelect O(n) avg for follow-up
> **R:** nums=[3,2,1,5,6,4], k=2: process each — heap grows to k=2 then evicts min; final heap=[5,6] (min on top), peek=5 ✓ → 2nd largest is 5 ✓ · Edge: k=1 → running max ✓; all same → return that value ✓

**Problem:** Given an integer array nums and an integer k, return the kth largest element in sorted order (not the kth distinct element). Elements may be negative and duplicates are allowed.

**Min-heap of size k.** After processing all elements, top is the kth largest.

```java
public int findKthLargest(int[] nums, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();
    for (int n : nums) {
        heap.offer(n);
        if (heap.size() > k) heap.poll();
    }
    return heap.peek();
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in a Stream | Easy | Streaming version — maintain heap dynamically as values arrive |
| K Closest Points to Origin | Medium | kth smallest by distance metric, same heap pattern |
| Top K Frequent Elements | Medium | Rank by frequency not raw value; bucket sort alternative |
| K Pairs with Smallest Sums | Medium | Heap over pairs from two sorted arrays |
| Wiggle Sort II | Medium | Related to median/partition — rearrange around median |

---

## Task Scheduler

> **U:** Tasks are uppercase letters A-Z; n = minimum cooldown intervals between same task; can execute different tasks or idle between; minimize total CPU intervals; task count per type may vary.
> **M:** "Most frequent tasks / cooldown" → Max-heap for greedy pick + cooldown queue tracking availability time (O(n log 26) = O(n))
> **R:** tasks=[A,A,A,B,B,B], n=2: freqs A=3,B=3; heap=[3,3]; t=1 pop A(→2) cooldown til t=3; t=2 pop B(→2) cooldown til t=4; t=3 heap empty, release A(2); t=3 pop A(→1) cooldown til t=5; ... total=8 ✓ · Edge: n=0 → no idle, return tasks.length ✓; one task type → (count-1)*(n+1)+1

**Problem:** Given tasks with cooldown n, find minimum intervals to complete all tasks.

**Approach:** Always execute the most frequent remaining task. If no valid task, idle.

```java
public int leastInterval(char[] tasks, int n) {
    int[] freq = new int[26];
    for (char t : tasks) freq[t - 'A']++;
    PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());
    for (int f : freq) if (f > 0) maxHeap.offer(f);

    Queue<int[]> cooldown = new LinkedList<>();  // [remaining_count, available_at_time]
    int time = 0;
    while (!maxHeap.isEmpty() || !cooldown.isEmpty()) {
        time++;
        if (!maxHeap.isEmpty()) {
            int cnt = maxHeap.poll() - 1;
            if (cnt > 0) cooldown.offer(new int[]{cnt, time + n});
        }
        if (!cooldown.isEmpty() && cooldown.peek()[1] == time) {
            maxHeap.offer(cooldown.poll()[0]);
        }
    }
    return time;
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reorganize String | Medium | Same idea — interleave by frequency with no adjacent repeat (n=1) |
| Rearrange String k Distance Apart | Medium | Generalize cooldown to exactly k positions apart |
| Course Schedule III | Hard | Greedy scheduling with deadlines instead of cooldowns |
| Find Minimum Time to Finish All Jobs | Hard | DP/backtracking — assign jobs to workers, minimize max |
| Maximum Units on a Truck | Medium | Greedy selection, not scheduling, but same max-heap pattern |

---

## Design Twitter

> **U:** Users post tweets (global timestamp order); follow/unfollow any user; getNewsFeed returns 10 most recent tweets from self + followees; a user always sees their own tweets; timestamps are unique.
> **M:** "Merge k sorted sequences by recency" → Max-heap over most recent tweet per user, iteratively pull next (O(follows · log(follows)) per getNewsFeed)
> **R:** user1 posts tweet 5, user2 posts tweet 10; user1 follows user2; getNewsFeed(1): push last tweet of each: (t=10,user2),(t=5,user1) into max-heap; pop (10,user2)→add, push user2's prev if any; pop (5,user1)→add; return [10,5,...] ✓ · Edge: user has no tweets and no followees → return [] ✓; unfollow removes from feed ✓

**Problem:** Design a simplified Twitter where users can post tweets, follow/unfollow other users, and retrieve the 10 most recent tweets in their news feed (from themselves and those they follow), ordered from most to least recent.

**Combine hash map + min-heap.** For each user, store their tweets. For the feed, merge-sort the top 10 across followed users.

```java
class Twitter {
    private Map<Integer, List<int[]>> tweets = new HashMap<>();  // userId → [timestamp, tweetId]
    private Map<Integer, Set<Integer>> following = new HashMap<>();
    private int time = 0;

    public void postTweet(int userId, int tweetId) {
        tweets.computeIfAbsent(userId, k -> new ArrayList<>()).add(new int[]{time++, tweetId});
    }

    public List<Integer> getNewsFeed(int userId) {
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> b[0] - a[0]);
        Set<Integer> users = new HashSet<>(following.getOrDefault(userId, new HashSet<>()));
        users.add(userId);
        for (int uid : users) {
            List<int[]> ts = tweets.getOrDefault(uid, Collections.emptyList());
            if (!ts.isEmpty()) {
                int idx = ts.size() - 1;
                heap.offer(new int[]{ts.get(idx)[0], ts.get(idx)[1], uid, idx});
            }
        }
        List<Integer> result = new ArrayList<>();
        while (!heap.isEmpty() && result.size() < 10) {
            int[] top = heap.poll();
            result.add(top[1]);
            if (top[3] > 0) {
                List<int[]> ts = tweets.get(top[2]);
                int prevIdx = top[3] - 1;
                heap.offer(new int[]{ts.get(prevIdx)[0], ts.get(prevIdx)[1], top[2], prevIdx});
            }
        }
        return result;
    }

    public void follow(int followerId, int followeeId) {
        following.computeIfAbsent(followerId, k -> new HashSet<>()).add(followeeId);
    }

    public void unfollow(int followerId, int followeeId) {
        following.getOrDefault(followerId, new HashSet<>()).remove(followeeId);
    }
}
```

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge K Sorted Lists | Hard | Core sub-problem: merge k users' tweet timelines by recency |
| LRU Cache | Medium | Design: HashMap + doubly linked list for O(1) ops |
| Find Median from Data Stream | Hard | Real-time ordered data structure — different invariant |
| Snapshot Array | Medium | Versioned data per key, similar to per-user tweet history |
| Design a Search Autocomplete System | Hard | Real-time feed filtering + ranking by frequency |

---

## Find Median from Data Stream (Hard)

> **U:** Integers arrive one at a time; findMedian() can be called at any point; median is exact (double if even count, int if odd); numbers can be negative; no constraints on value range.
> **M:** "Running median" → Two heaps: max-heap (lower half) + min-heap (upper half), balanced so |lower| - |upper| ≤ 1 (O(log n) add, O(1) median)
> **R:** add(1): lower=[1], upper=[]; add(2): push 2→upper=[2], lower=[1]; add(3): push 3 to lower=[3,1], move top 3 to upper=[2,3], rebalance move 2 back → lower=[2,1], upper=[3]; findMedian()→lower.peek()=2 ✓ · Edge: even count → average of both tops ✓; all same → median = that value ✓

**Problem:** Implement a MedianFinder class that supports addNum(int num) to add a number from the data stream, and findMedian() which returns the median of all current elements. If even count, return the average of the two middle values.

**Two heaps:** max-heap for the lower half, min-heap for the upper half. Keep them balanced within size 1.

```java
class MedianFinder {
    private PriorityQueue<Integer> lower = new PriorityQueue<>(Collections.reverseOrder());
    private PriorityQueue<Integer> upper = new PriorityQueue<>();

    public void addNum(int num) {
        lower.offer(num);
        upper.offer(lower.poll());
        if (upper.size() > lower.size()) lower.offer(upper.poll());
    }

    public double findMedian() {
        if (lower.size() > upper.size()) return lower.peek();
        return (lower.peek() + upper.peek()) / 2.0;
    }
}
```

**Invariant:** `lower.size() == upper.size()` or `lower.size() == upper.size() + 1`. Median is `lower.peek()` or average of both tops.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sliding Window Median | Hard | Same two-heap idea but values enter and leave a window |
| IPO (maximize capital) | Hard | Also uses two heaps for greedy selection with constraints |
| Kth Largest Element in a Stream | Easy | Kth not median — single min-heap sufficient |
| Data Stream as Disjoint Intervals | Hard | Real-time ordered data structure, different invariant |
| Find Median from Data Stream (delete variant) | Hard | Add lazy deletion with a HashSet to handle removals |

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
