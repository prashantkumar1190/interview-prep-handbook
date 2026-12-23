---
id: dsa-linear-structures-overview
title: Module 02 — Linear Structures
slug: /dsa/linear-structures/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 02 — Linear Structures

## Concepts

### Linked Lists
- Singly vs doubly linked — when does the extra pointer pay off?
- Runner technique (fast/slow pointers) for cycle detection, midpoint
- Reversal in-place
- Dummy head node — why it simplifies edge cases

### Stacks
- LIFO — what problems have LIFO structure?
- Call stack, undo/redo, expression evaluation, DFS
- Implement with array vs linked list

### Queues
- FIFO — BFS, sliding window problems, task scheduling
- Deque (double-ended queue) — when you need both ends

### Monotonic Stack / Queue *(high-value underrated pattern)*
- Monotonic stack: maintains elements in increasing or decreasing order
- Use cases: next greater element, largest rectangle in histogram, daily temperatures
- Monotonic deque: sliding window maximum — O(n) instead of O(n²)
- Key insight: when you pop an element, you've found the answer for it

## Practice Problems

**Stack:**
- Valid Parentheses
- Min Stack
- Daily Temperatures (monotonic)
- Largest Rectangle in Histogram (monotonic)

**Queue / Deque:**
- Sliding Window Maximum
- Design Circular Queue

**Linked List:**
- Reverse Linked List
- Detect Cycle (Floyd's algorithm)
- Merge Two Sorted Lists
- LRU Cache (linked list + hash map combined)
