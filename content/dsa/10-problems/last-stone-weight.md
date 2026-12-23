---
id: last-stone-weight
title: Last Stone Weight
slug: /dsa/problems/last-stone-weight
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - heap
---

# Last Stone Weight

## Problem

Given an array of stone weights, repeatedly smash the two heaviest together. If equal both are destroyed; if unequal the difference is put back. Return the weight of the last stone, or 0 if none remain.

## Approach

> **U:** All weights are positive integers; smash two heaviest; if equal both destroyed, if unequal difference pushed back; return weight of last stone (0 if none remain).
> **M:** "Repeated max access" → Max-heap (always need two heaviest) O(n log n)
> **R:** [2,7,4,1,8,1]: pop 8,7→diff=1 push 1; pop 4,2→diff=2 push 2; pop 2,1→diff=1 push 1; pop 1,1→equal nothing pushed; heap=[1], return 1 ✓ · Edge: `[1]` → 1 ✓; `[2,2]` → both destroyed, return 0 ✓

**Use max-heap.** Repeatedly take two heaviest; if unequal, push difference back.

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | General k-th — heap size k not always popping the top |
| Minimum Cost to Connect Sticks | Medium | Same pattern — repeatedly merge two smallest (min-heap) |
| Reorganize String | Medium | Max-heap to greedily pick most-frequent character |
| Task Scheduler | Medium | Also uses max-heap for greedy scheduling with cooldown |
| Stone Game | Medium | DP game-theory variant — optimal play, not simulation |
