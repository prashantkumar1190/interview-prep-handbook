---
id: daily-temperatures
title: Daily Temperatures
slug: /dsa/problems/daily-temperatures
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - stack
---

# Daily Temperatures

## Problem

Given an array of daily temperatures, return an array where `result[i]` is the number of days until a warmer temperature. If no future warmer day exists, use 0.

## Approach

> **U:** Array of temps, return array where result[i] = days until warmer; no future warmer day → 0; temps in range 30–100.
> **M:** "Nearest greater element to the right" → Monotonic decreasing stack of indices (pop when warmer found) (O(n))
> **R:** Trace `[73,74,75,71,69,72]`: push 0(73); i=1,74>73 pop→result[0]=1,push 1; i=2,75>74 pop→result[1]=1,push 2; i=3,71<75 push 3; i=4,69<71 push 4; i=5,72>69 pop→result[4]=1,72>71 pop→result[3]=2; push 5 → `[1,1,4,2,1,0]` ✓

**Pattern:** Monotonic decreasing stack of indices. When we find a warmer day, resolve all colder days waiting in the stack.

## Complexity

O(n) — each index pushed and popped at most once.

## Solution

```java
public int[] dailyTemperatures(int[] temps) {
    int[] result = new int[temps.length];
    Deque<Integer> stack = new ArrayDeque<>();  // indices, decreasing temps
    for (int i = 0; i < temps.length; i++) {
        while (!stack.isEmpty() && temps[i] > temps[stack.peek()]) {
            int j = stack.pop();
            result[j] = i - j;
        }
        stack.push(i);
    }
    return result;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Next Greater Element I | Easy | Return values not day count; look up from a second array |
| Next Greater Element II | Medium | Circular array — iterate twice with modulo indexing |
| Online Stock Span | Medium | Days since last price ≥ current (backward span, not forward) |
| Largest Rectangle in Histogram | Hard | Monotonic increasing stack — pop on smaller element |
