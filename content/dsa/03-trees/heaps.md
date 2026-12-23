---
id: dsa-trees-heaps
title: Heaps & Priority Queues
slug: /dsa/trees/heaps
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Heaps & Priority Queues

## What It Is

A **heap** is a complete binary tree where every parent satisfies the heap property:
- **Max-heap:** parent ≥ children (root is maximum)
- **Min-heap:** parent ≤ children (root is minimum)

A **priority queue** is the abstract data type — heap is the most common implementation.

```
Max-heap:          Min-heap:
     9                  1
    / \                / \
   7   8              3   2
  / \ /              / \ /
 6  5 4             7  5 4
```

**Stored as an array** (complete binary tree maps perfectly):
```
index: 0  1  2  3  4  5  6
value: 9  7  8  6  5  4  ...

Parent of i:    (i - 1) // 2
Left child:     2*i + 1
Right child:    2*i + 2
```

---

## Complexity

| Operation | Heap |
|-----------|------|
| Insert | O(log n) — bubble up |
| Extract min/max | O(log n) — bubble down |
| Peek min/max | O(1) — always at root |
| Build heap from array | O(n) — not O(n log n) |
| Search | O(n) — no search order guarantee |

**Why build heap is O(n):** most nodes are near the bottom and don't need to bubble down far. Formal proof uses the sum of a geometric series.

---

## Java `PriorityQueue`

Java's `PriorityQueue` is a **min-heap** by default. Use `Collections.reverseOrder()` for a max-heap.

```java
// Min-heap (default)
PriorityQueue<Integer> minHeap = new PriorityQueue<>();
minHeap.offer(x);              // O(log n) insert
int min = minHeap.poll();      // O(log n) extract min
int peek = minHeap.peek();     // O(1) peek min (no remove)

// Build from collection — O(n)
List<Integer> nums = Arrays.asList(3, 1, 4, 1, 5, 9);
PriorityQueue<Integer> pq = new PriorityQueue<>(nums);

// Max-heap: reverse order comparator
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());
maxHeap.offer(val);
int max = maxHeap.poll();      // returns maximum

// Size check
pq.size();      // number of elements
pq.isEmpty();   // true if empty

// Heap of int[] sorted by first element
PriorityQueue<int[]> h = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));
h.offer(new int[]{priority, item});
```

---

## Core Use Cases

### Top-K Elements

**K largest:** maintain a min-heap of size k. When heap exceeds k, pop the smallest. What remains is the k largest.

```java
int findKthLargest(int[] nums, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();  // min-heap
    for (int n : nums) {
        heap.offer(n);
        if (heap.size() > k) {
            heap.poll();   // remove smallest
        }
    }
    return heap.peek();   // kth largest = smallest remaining
}
// Time O(n log k), Space O(k)
```

**K smallest:** maintain a max-heap of size k. Pop the largest when exceeding k.

```java
int[][] kClosestPoints(int[][] points, int k) {
    // max-heap by distance — evict farthest when size exceeds k
    PriorityQueue<int[]> heap = new PriorityQueue<>(
        (a, b) -> (b[0]*b[0] + b[1]*b[1]) - (a[0]*a[0] + a[1]*a[1])
    );
    for (int[] point : points) {
        heap.offer(point);
        if (heap.size() > k) {
            heap.poll();
        }
    }
    return heap.toArray(new int[0][]);
}
```

### Merge K Sorted Lists

```java
ListNode mergeKSortedLists(ListNode[] lists) {
    PriorityQueue<ListNode> heap = new PriorityQueue<>(
        Comparator.comparingInt(n -> n.val)
    );
    for (ListNode node : lists) {
        if (node != null) heap.offer(node);
    }

    ListNode dummy = new ListNode(0);
    ListNode curr = dummy;

    while (!heap.isEmpty()) {
        ListNode node = heap.poll();
        curr.next = node;
        curr = curr.next;
        if (node.next != null) {
            heap.offer(node.next);
        }
    }

    return dummy.next;
}
// Time O(n log k) where n = total nodes, k = number of lists
```

### Find Median from Data Stream

Two heaps: max-heap for lower half, min-heap for upper half.

```java
class MedianFinder {
    private PriorityQueue<Integer> lower; // max-heap — lower half
    private PriorityQueue<Integer> upper; // min-heap — upper half

    public MedianFinder() {
        lower = new PriorityQueue<>(Collections.reverseOrder());
        upper = new PriorityQueue<>();
    }

    public void addNum(int num) {
        lower.offer(num);

        // Ensure max(lower) <= min(upper)
        if (!lower.isEmpty() && !upper.isEmpty() && lower.peek() > upper.peek()) {
            upper.offer(lower.poll());
        }

        // Balance sizes: lower can have at most 1 more than upper
        if (lower.size() > upper.size() + 1) {
            upper.offer(lower.poll());
        } else if (upper.size() > lower.size()) {
            lower.offer(upper.poll());
        }
    }

    public double findMedian() {
        if (lower.size() > upper.size()) {
            return lower.peek();
        }
        return (lower.peek() + upper.peek()) / 2.0;
    }
}
```

---

## Task Scheduler

```java
// Task Scheduler — minimum time to complete tasks with cooldown n
int leastInterval(char[] tasks, int n) {
    int[] counts = new int[26];
    for (char t : tasks) counts[t - 'A']++;

    int maxCount = 0;
    for (int c : counts) maxCount = Math.max(maxCount, c);

    int maxCountTasks = 0;
    for (int c : counts) if (c == maxCount) maxCountTasks++;

    // Minimum time = max idle slots + number of tasks
    // Or just tasks.length if tasks fill all idle slots
    return Math.max(tasks.length, (maxCount - 1) * (n + 1) + maxCountTasks);
}
```

---

## Heap vs Sorted List

| Use case | Heap | Sorted List |
|----------|------|-------------|
| Repeated min/max access | O(log n) | O(1) + O(n) sort |
| K largest/smallest | O(n log k) | O(n log n) |
| Dynamic insertions | O(log n) | O(n) |
| Arbitrary access | O(n) | O(log n) binary search |

**Rule:** reach for a heap when you need repeated access to the min or max of a dynamic set.

---

## Pitfalls

**Pitfall 1: PriorityQueue is min-heap — use reverseOrder() for max**
```java
// WRONG for max — this returns minimum
PriorityQueue<Integer> pq = new PriorityQueue<>();
pq.offer(val);
int max = pq.poll();  // returns minimum, not maximum

// RIGHT for max-heap
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());
maxHeap.offer(val);
int max = maxHeap.poll();  // returns maximum
```

**Pitfall 2: PriorityQueue doesn't support indexed access**
Unlike Python's `heap[0]`, Java's `PriorityQueue` doesn't guarantee array-index order internally. Use `peek()` for the min/max; don't iterate expecting sorted order.

**Pitfall 3: Can't update priority of an existing element**
No decrease-key operation. Standard workaround: mark old entry as deleted (via a set), push new entry, skip deleted entries on pop.

**Pitfall 4: Custom comparator with int overflow**
```java
// WRONG — subtraction can overflow for large ints
PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> a[0] - b[0]);

// RIGHT — use Integer.compare or Comparator.comparingInt
PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a -> a[0]));
```

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Kth Largest Element | Min-heap size k | O(n log k) |
| K Closest Points | Max-heap size k | O(n log k) |
| Find Median from Data Stream | Two heaps | O(log n) add |
| Merge K Sorted Lists | Min-heap | O(n log k) |
| Task Scheduler | Count + math | O(n) |
| Kth Largest in Stream | Min-heap size k | O(log k) add |
| Top K Frequent Elements | Heap or bucket sort | O(n log k) |
