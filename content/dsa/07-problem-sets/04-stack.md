---
id: dsa-problem-sets-stack
title: Stack
slug: /dsa/problem-sets/stack
track: dsa
prerequisites: []
minutes: 13
tags: []
---

# Stack

## Core Idea

A stack is LIFO (last in, first out). Push and pop from the same end.

**Use `Deque<Integer> stack = new ArrayDeque<>()` in Java** — preferred over `Stack<T>` (legacy, synchronized).

**Reach for a stack when:**
- You need to match/balance pairs (parentheses, braces)
- You need to track "what came before" at each step
- You need the nearest greater/smaller element (monotonic stack)

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Valid Parentheses](../10-problems/valid-parentheses.md) | Easy |
| [Min Stack](../10-problems/min-stack.md) | Medium |
| [Evaluate Reverse Polish Notation](../10-problems/evaluate-reverse-polish-notation.md) | Medium |
| [Generate Parentheses](../10-problems/generate-parentheses.md) | Medium |
| [Daily Temperatures](../10-problems/daily-temperatures.md) | Medium |
| [Car Fleet](../10-problems/car-fleet.md) | Medium |
| [Largest Rectangle in Histogram](../10-problems/largest-rectangle-in-histogram.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Min Stack — can you do it with one stack instead of two?"*
   → Yes: store pairs `[value, currentMin]` in one stack. Same O(1) operations, same O(n) space. The parallel-stack version is equivalent but cleaner to explain.

2. *"Can you implement a queue using two stacks? A stack using two queues?"*
   → Queue with two stacks: push to stack1; to dequeue, pour stack1 into stack2 if stack2 is empty, then pop from stack2. Amortized O(1) per operation.

3. *"Largest Rectangle — why do bars in the stack extend back when we backtrack `start`?"*
   → When we pop a taller bar because we find a shorter one, the shorter bar can extend to where the taller bar started. The `start = top[0]` line captures this — it "inherits" the left boundary.

4. *"Daily Temperatures — can you do it in O(1) space?"*
   → Not while maintaining O(n) time. The stack is necessary to track unsatisfied days. With O(1) space, you'd need O(n²) time.

5. *"Generate Parentheses — how many total valid strings are there for n=4?"*
   → Catalan number: `C(n) = C(2n, n) / (n+1)`. For n=4: `C(4) = 14`. Interviewers sometimes ask for the count formula.

**Monotonic stack patterns:**

| Problem Type | Stack holds | Pop condition |
|---|---|---|
| Next greater element | Indices, values decreasing | Current > stack top value |
| Largest rectangle | [index, height] increasing | Current < stack top height |
| Daily temperatures | Indices, temps decreasing | Warmer day found |
| Trapping rain water | Indices | Taller wall found |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Next Greater Element I & II | Easy/Medium | Circular array for II (use modulo) |
| Decode String | Medium | Stack-based decode: `k[pattern]` |
| Asteroid Collision | Medium | Stack with collision rules |
| Remove K Digits | Medium | Monotonic stack for smallest number |
| Basic Calculator II | Medium | Stack with operators and signs |

---

## Pattern Recognition

```
"Matching brackets/pairs"         → Stack for open brackets
"Nearest greater/smaller"         → Monotonic stack (pop when found)
"Track minimum/maximum so far"    → Parallel tracking stack or pair stack
"Need O(1) min/max on stack"      → MinStack with running min
"Evaluate expression"             → Operator stack + operand stack
"Generate all valid arrangements" → Backtracking with open/close counters
```
