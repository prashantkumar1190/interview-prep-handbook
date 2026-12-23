---
id: car-fleet
title: Car Fleet
slug: /dsa/problems/car-fleet
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - stack
---

# Car Fleet

## Problem

Cars driving toward a target. A faster car behind a slower car catches up and forms one fleet. Return the number of fleets that arrive at the target.

## Approach

> **U:** All cars same target; return int count of fleets; cars start at distinct positions; speed > 0; a faster car behind a slower one merges (forms one fleet).
> **M:** "Process closest-to-target first, track fleet formation" → Sort descending by position + monotonic stack of arrival times (O(n log n))
> **R:** target=12, pos=[10,8], speed=[2,4]: times=[1.0,1.0] sorted desc by pos → stack: push 1.0; 1.0≤1.0 merge (no push) → size=1 fleet ✓ · Edge: single car → 1 fleet ✓

Sort by position (descending = closest to target first). Push time-to-target. If current car's time ≤ stack top, it merges (absorbed by the fleet ahead).

## Complexity

O(n log n) for the sort; O(n) space for the stack.

## Solution

```java
public int carFleet(int target, int[] position, int[] speed) {
    int n = position.length;
    double[][] cars = new double[n][2];
    for (int i = 0; i < n; i++) {
        cars[i][0] = position[i];
        cars[i][1] = (double)(target - position[i]) / speed[i];
    }
    Arrays.sort(cars, (a, b) -> Double.compare(b[0], a[0]));  // descending position

    Deque<Double> stack = new ArrayDeque<>();
    for (double[] car : cars) {
        double time = car[1];
        if (stack.isEmpty() || time > stack.peek()) {
            stack.push(time);  // new fleet
        }
        // else: this car merges with the fleet ahead
    }
    return stack.size();
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Merge overlapping ranges, not speed-based fleets |
| Meeting Rooms II | Medium | Min-heap of end times to count concurrent meetings |
| Minimum Number of Arrows to Burst Balloons | Medium | Greedy interval coverage — no speed concept |
| Task Scheduler | Medium | Greedy scheduling with cooldown, not positional merging |
