---
id: dsa-linear-structures-queues
title: Queues & Deques
slug: /dsa/linear-structures/queues
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Queues & Deques

## What It Is

A **queue** is **First In, First Out (FIFO)**. The first thing enqueued is the first thing dequeued — like a line at a coffee shop.

A **deque** (double-ended queue) allows enqueue/dequeue at both ends in O(1). More flexible.

```
Queue:
enqueue(1) enqueue(2) enqueue(3)
→ front: [1, 2, 3] :back

dequeue() → 1
dequeue() → 2

Deque:
appendleft(0) → [0, 1, 2, 3]
pop()         → 3
popleft()     → 0
```

---

## Complexity

| Operation | Queue | Deque |
|-----------|-------|-------|
| Enqueue / append | O(1) | O(1) |
| Dequeue / popleft | O(1) | O(1) |
| Peek front | O(1) | O(1) |
| Peek back | — | O(1) |

**Don't use a list as a queue** — `list.pop(0)` is O(n) because it shifts all elements.

---

## Implementation in Java

```java
Deque<Integer> q = new ArrayDeque<>();

q.offer(x);       // enqueue at right — O(1)   (also: q.addLast(x))
q.poll();         // dequeue from left — O(1)  (also: q.pollFirst())
q.peek();         // peek front — O(1)         (also: q.peekFirst())
q.peekLast();     // peek back — O(1)
q.offerFirst(x);  // prepend at left — O(1)   (also: q.addFirst(x))
q.pollLast();     // remove from right — O(1)
q.size();         // O(1)
q.isEmpty();      // O(1)
```

---

## When to Reach for a Queue

**BFS.** Any "shortest path in unweighted graph" or "spread from source" problem uses a queue.

| Problem type | Why queue |
|-------------|-----------|
| BFS / level-order traversal | Process nodes level by level |
| "Minimum steps to reach X" | BFS guarantees shortest path |
| "Spread from multiple sources" | Multi-source BFS: seed all sources at once |
| Task scheduling / FIFO processing | Queue models arrival order |

---

## BFS Template

```java
int bfs(int start, int goal, Map<Integer, List<Integer>> graph) {
    Deque<Integer> queue = new ArrayDeque<>();
    Set<Integer> visited = new HashSet<>();
    queue.offer(start);
    visited.add(start);
    int steps = 0;

    while (!queue.isEmpty()) {
        int size = queue.size();
        for (int i = 0; i < size; i++) {   // process one level at a time
            int node = queue.poll();

            if (node == goal) return steps;

            for (int neighbor : graph.getOrDefault(node, Collections.emptyList())) {
                if (!visited.contains(neighbor)) {
                    visited.add(neighbor);
                    queue.offer(neighbor);
                }
            }
        }
        steps++;
    }

    return -1;   // not found
}
```

**Key details:**
- `visited` set must be populated **when enqueuing**, not when dequeuing — otherwise you enqueue duplicates
- The inner `for _ in range(len(queue))` trick processes one level per iteration — use it when you need level count

---

## Multi-Source BFS

Seed the queue with all starting sources at once. BFS naturally expands outward from all of them simultaneously.

```java
// Rotting Oranges — spread from all rotten oranges at time 0
int orangesRotting(int[][] grid) {
    int rows = grid.length, cols = grid[0].length;
    Deque<int[]> queue = new ArrayDeque<>();
    int fresh = 0;

    for (int r = 0; r < rows; r++) {
        for (int c = 0; c < cols; c++) {
            if (grid[r][c] == 2) {
                queue.offer(new int[]{r, c, 0});   // {row, col, time}
            } else if (grid[r][c] == 1) {
                fresh++;
            }
        }
    }

    int maxTime = 0;
    int[][] dirs = {{0,1},{0,-1},{1,0},{-1,0}};

    while (!queue.isEmpty()) {
        int[] curr = queue.poll();
        int r = curr[0], c = curr[1], time = curr[2];

        for (int[] d : dirs) {
            int nr = r + d[0], nc = c + d[1];
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] == 1) {
                grid[nr][nc] = 2;
                fresh--;
                maxTime = Math.max(maxTime, time + 1);
                queue.offer(new int[]{nr, nc, time + 1});
            }
        }
    }

    return fresh == 0 ? maxTime : -1;
}
```

---

## Level-Order Traversal (BFS on Trees)

```java
// Binary Tree Level Order Traversal
List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;

    Deque<TreeNode> queue = new ArrayDeque<>();
    queue.offer(root);

    while (!queue.isEmpty()) {
        List<Integer> level = new ArrayList<>();
        int size = queue.size();
        for (int i = 0; i < size; i++) {   // all nodes at current level
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null)  queue.offer(node.left);
            if (node.right != null) queue.offer(node.right);
        }
        result.add(level);
    }

    return result;
}
```

---

## Deque for Sliding Window

A deque maintains a useful subset of elements from a window. See monotonic.md for the full sliding window maximum pattern — that's the canonical deque use case.

---

## Java Specifics

```java
// ArrayDeque — preferred for both Queue and Deque (faster than LinkedList)
Deque<Integer> queue = new ArrayDeque<>();
queue.offer(x);       // enqueue (returns false if full, never throws)
queue.add(x);         // enqueue (throws if full — same for unbounded)
queue.poll();         // dequeue, returns null if empty
queue.remove();       // dequeue, throws NoSuchElementException if empty
queue.peek();         // peek front, returns null if empty

// Deque (double-ended)
Deque<Integer> deq = new ArrayDeque<>();
deq.offerFirst(x);    // prepend
deq.offerLast(x);     // append (same as offer)
deq.pollFirst();      // remove from front (same as poll)
deq.pollLast();       // remove from back
deq.peekFirst();      // peek front (same as peek)
deq.peekLast();       // peek back

// PriorityQueue — min-heap by default
PriorityQueue<Integer> minHeap = new PriorityQueue<>();
PriorityQueue<Integer> maxHeap = new PriorityQueue<>(Collections.reverseOrder());
minHeap.offer(x);     // O(log n)
minHeap.poll();       // remove min — O(log n)
minHeap.peek();       // see min — O(1)

// Queue backed by LinkedList (less common, same interface)
Queue<Integer> q = new LinkedList<>();
q.offer(x);
q.poll();
```

---

## Pitfalls

**Pitfall 1: Using `add`/`remove` vs `offer`/`poll`**
```java
// add() and remove() throw exceptions on failure
// offer() and poll() return null/false — safer for queue logic
Deque<Integer> q = new ArrayDeque<>();
q.poll();    // returns null — safe
q.remove();  // throws NoSuchElementException — dangerous if empty
```

**Pitfall 2: Mark visited when enqueuing, not dequeuing**
```java
// WRONG — enqueues duplicates before they're dequeued
while (!queue.isEmpty()) {
    int node = queue.poll();
    visited.add(node);           // too late
    for (int neighbor : graph.get(node)) queue.offer(neighbor);
}

// RIGHT — mark visited before enqueuing
visited.add(start);
queue.offer(start);
while (!queue.isEmpty()) {
    int node = queue.poll();
    for (int neighbor : graph.get(node)) {
        if (!visited.contains(neighbor)) {
            visited.add(neighbor);   // mark here
            queue.offer(neighbor);
        }
    }
}
```

**Pitfall 3: `size()` snapshot for level processing**
```java
// Cache size before the inner loop — queue grows as you process
int size = queue.size();          // snapshot current level size
for (int i = 0; i < size; i++) { // only process this level
    int node = queue.poll();
    // ... add children
}
// WRONG: for (int i = 0; i < queue.size(); i++) — size changes mid-loop
```

---

## Practice Problems

| Problem | Technique | Complexity |
|---------|-----------|------------|
| Binary Tree Level Order Traversal | BFS level-by-level | O(n) |
| Binary Tree Right Side View | BFS, take last of each level | O(n) |
| Number of Islands | BFS flood fill | O(m·n) |
| Rotting Oranges | Multi-source BFS | O(m·n) |
| Word Ladder | BFS on word graph | O(M²·N) |
| Walls and Gates | Multi-source BFS | O(m·n) |
| Sliding Window Maximum | Monotonic deque (see monotonic.md) | O(n) |
