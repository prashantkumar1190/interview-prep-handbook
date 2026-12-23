---
id: min-stack
title: Min Stack
slug: /dsa/problems/min-stack
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - stack
---

# Min Stack

## Problem

Build a `MinStack` class: a stack with the usual `push`, `pop` and `top`, plus `getMin`, which returns the smallest value currently on the stack. Every operation must run in O(1) time.

## Examples

**Example 1**

```input
MinStack(); push(-2); push(0); push(-3); getMin()→-3; pop(); top()→0; getMin()→-2
```

```output
-3
0
-2
```

## Constraints

- −2³¹ ≤ val ≤ 2³¹ − 1

## Approach

> **U:** All stack ops; getMin must be O(1) — not O(n) scan; stack will not be empty on pop/top/getMin calls.
> **M:** "Track minimum so far at each position" → Parallel min stack that mirrors the main stack (O(1) all ops, O(n) space)
> **R:** push(5),push(3),push(7): main=[7,3,5], minStack=[3,3,5]; getMin()=3 ✓; pop(): main=[3,5], minStack=[3,5]; getMin()=3 ✓ · Edge: push(-1) → minStack top becomes -1 ✓

**Key insight:** Maintain a parallel "min stack" that stores the current minimum up to each position.

## Complexity

O(1) all operations — push, pop, top, getMin. O(n) space for the parallel min stack.

## Solution

```java
class MinStack {
    private Deque<Integer> stack = new ArrayDeque<>();
    private Deque<Integer> minStack = new ArrayDeque<>();

    public void push(int val) {
        stack.push(val);
        int currentMin = minStack.isEmpty() ? val : Math.min(val, minStack.peek());
        minStack.push(currentMin);
    }

    public void pop() {
        stack.pop();
        minStack.pop();
    }

    public int top() { return stack.peek(); }
    public int getMin() { return minStack.peek(); }
}
```

## Starter code

```java starter
import java.util.*;

class MinStack {
    // Use two stacks: one for values, one for minimums

    public MinStack() {}

    public void push(int val) {}

    public void pop() {}

    public int top() { return 0; }

    public int getMin() { return 0; }

    public static void main(String[] args) {
        MinStack ms = new MinStack();
        ms.push(-2); ms.push(0); ms.push(-3);
        System.out.println(ms.getMin()); // -3
        ms.pop();
        System.out.println(ms.top());    // 0
        System.out.println(ms.getMin()); // -2
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Parentheses | Easy | No min-tracking — just match and balance brackets |
| Maximum Frequency Stack | Hard | Pop most-frequently-pushed element — not minimum |
| Online Stock Span | Medium | Monotonic stack for span, not running minimum |
| Design Browser History | Medium | Stack with forward/back navigation — no aggregation |
