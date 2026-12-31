---
id: task-scheduler
title: Task Scheduler
slug: /dsa/problems/task-scheduler
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - heap
---

# Task Scheduler

## Problem

Given tasks with cooldown n, find minimum intervals to complete all tasks.

## Approach

> **U:** Tasks are uppercase letters A-Z; n = minimum cooldown intervals between same task; can execute different tasks or idle between; minimize total CPU intervals; task count per type may vary.
> **M:** "Most frequent tasks / cooldown" → Max-heap for greedy pick + cooldown queue tracking availability time (O(n log 26) = O(n))
> **R:** tasks=[A,A,A,B,B,B], n=2: freqs A=3,B=3; heap=[3,3]; t=1 pop A(→2) cooldown til t=3; t=2 pop B(→2) cooldown til t=4; t=3 heap empty, release A(2); t=3 pop A(→1) cooldown til t=5; ... total=8 ✓ · Edge: n=0 → no idle, return tasks.length ✓; one task type → (count-1)*(n+1)+1

Always execute the most frequent remaining task. If no valid task, idle.

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Reorganize String | Medium | Same idea — interleave by frequency with no adjacent repeat (n=1) |
| Rearrange String k Distance Apart | Medium | Generalize cooldown to exactly k positions apart |
| Course Schedule III | Hard | Greedy scheduling with deadlines instead of cooldowns |
| Find Minimum Time to Finish All Jobs | Hard | DP/backtracking — assign jobs to workers, minimize max |
| Maximum Units on a Truck | Medium | Greedy selection, not scheduling, but same max-heap pattern |
