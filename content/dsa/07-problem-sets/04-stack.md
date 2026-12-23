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

## Valid Parentheses

> **U:** Only `()[]{}` chars; return bool; empty string → true; string of only openers → false; can s have other chars? (assume no)
> **M:** "Nested brackets / previous state" → Stack (push open, pop+verify on close) (O(n))
> **R:** Trace `"()[]{}"`: push (, pop match ✓; push [, pop match ✓; push {, pop match ✓; stack empty → `true` ✓ · Edge: `"]"` → stack empty on close → `false` ✓

**Problem:** Given a string of `()[]{}`, return true if every opening bracket has a matching closing bracket in the correct order.

```java
public boolean isValid(String s) {
    Deque<Character> stack = new ArrayDeque<>();
    for (char c : s.toCharArray()) {
        if (c == '(' || c == '{' || c == '[') {
            stack.push(c);
        } else {
            if (stack.isEmpty()) return false;
            char top = stack.pop();
            if (c == ')' && top != '(') return false;
            if (c == '}' && top != '{') return false;
            if (c == ']' && top != '[') return false;
        }
    }
    return stack.isEmpty();
}
```

**Complexity:** O(n) time, O(n) space — each character pushed and popped at most once.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Min Stack | Easy | Stack must also support `getMin()` in O(1) |
| Evaluate Reverse Polish Notation | Medium | Stack of numbers, not bracket pairs |
| Generate Parentheses | Medium | Generate all valid combos via backtracking — not validate |
| Longest Valid Parentheses | Hard | Longest valid substring — DP or stack with index tracking |
| Decode String | Medium | Stack-based decode of `k[pattern]` expressions |

---

## Min Stack

> **U:** All stack ops; getMin must be O(1) — not O(n) scan; stack will not be empty on pop/top/getMin calls.
> **M:** "Track minimum so far at each position" → Parallel min stack that mirrors the main stack (O(1) all ops, O(n) space)
> **R:** push(5),push(3),push(7): main=[7,3,5], minStack=[3,3,5]; getMin()=3 ✓; pop(): main=[3,5], minStack=[3,5]; getMin()=3 ✓ · Edge: push(-1) → minStack top becomes -1 ✓

**Problem:** Design a stack that supports `push`, `pop`, `top`, and `getMin` — all in O(1) time.

**Key insight:** Maintain a parallel "min stack" that stores the current minimum up to each position.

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

**Complexity:** O(1) all operations — push, pop, top, getMin. O(n) space for the parallel min stack.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Parentheses | Easy | No min-tracking — just match and balance brackets |
| Maximum Frequency Stack | Hard | Pop most-frequently-pushed element — not minimum |
| Online Stock Span | Medium | Monotonic stack for span, not running minimum |
| Design Browser History | Medium | Stack with forward/back navigation — no aggregation |

---

## Evaluate Reverse Polish Notation

> **U:** Tokens are integers or `+`,`-`,`*`,`/`; integer division truncates toward zero; guaranteed valid expression; integers fit in 32-bit.
> **M:** "Evaluate expression with operators" → Operand stack; on operator pop two, compute, push result (O(n))
> **R:** Trace `["2","1","+","3","*"]`: push 2, push 1, `+` → pop(1,2) push 3, push 3, `*` → pop(3,3) push 9 → `9` ✓ · Edge: `-` and `/` are not commutative — pop b first, a second, compute a-b ✓

**Problem:** Evaluate an arithmetic expression in Reverse Polish Notation. Tokens are integers or `+`, `-`, `*`, `/`. Division truncates toward zero.

```java
public int evalRPN(String[] tokens) {
    Deque<Integer> stack = new ArrayDeque<>();
    for (String t : tokens) {
        switch (t) {
            case "+": stack.push(stack.pop() + stack.pop()); break;
            case "-": { int b = stack.pop(), a = stack.pop(); stack.push(a - b); break; }
            case "*": stack.push(stack.pop() * stack.pop()); break;
            case "/": { int b = stack.pop(), a = stack.pop(); stack.push(a / b); break; }
            default:  stack.push(Integer.parseInt(t));
        }
    }
    return stack.pop();
}
```

**Note:** `-` and `/` are not commutative — pop `b` first, then `a`, compute `a op b`.

**Complexity:** O(n) time, O(n) space — single pass through tokens, stack holds at most n/2 values.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Basic Calculator | Hard | Infix expression with parentheses and `+`/`-` — handle precedence |
| Basic Calculator II | Medium | Infix with all four operators, no parentheses |
| Decode String | Medium | Stack to expand `k[pattern]` — string not numeric |
| Simplify Path | Medium | Stack to resolve `../` components in a Unix path |

---

## Generate Parentheses

> **U:** n pairs of parentheses; return all well-formed combinations; n ≥ 1; order doesn't matter.
> **M:** "Count/enumerate combinations" → Backtracking with open/close counters; prune invalid branches (O(4^n/√n) results)
> **R:** n=2: open<2 add `(` → `((` → close<open add `)` → `(()` → `)` → `(())`; also `()(` → `()()` → 2 strings ✓ · Edge: n=1 → `["()"]` ✓

**Problem:** Given n pairs of parentheses, return all combinations of well-formed (correctly nested) parenthesis strings of length 2n.

**Approach:** Backtracking. Rule: add `(` if `open < n`; add `)` if `close < open`.

```java
public List<String> generateParenthesis(int n) {
    List<String> result = new ArrayList<>();
    backtrack(result, "", 0, 0, n);
    return result;
}

private void backtrack(List<String> result, String current, int open, int close, int n) {
    if (current.length() == 2 * n) {
        result.add(current);
        return;
    }
    if (open < n) backtrack(result, current + "(", open + 1, close, n);
    if (close < open) backtrack(result, current + ")", open, close + 1, n);
}
```

**Complexity:** O(4^n / √n) — the nth Catalan number gives the count of valid strings; each has length 2n.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Parentheses | Easy | Validate a given string — not generate all possibilities |
| Letter Combinations of a Phone Number | Medium | Backtrack over character choices, not bracket counts |
| N-Queens | Hard | Backtracking with stricter positional constraints per row |
| Palindrome Partitioning | Medium | Backtrack over partition points with palindrome check |

---

## Daily Temperatures

> **U:** Array of temps, return array where result[i] = days until warmer; no future warmer day → 0; temps in range 30–100.
> **M:** "Nearest greater element to the right" → Monotonic decreasing stack of indices (pop when warmer found) (O(n))
> **R:** Trace `[73,74,75,71,69,72]`: push 0(73); i=1,74>73 pop→result[0]=1,push 1; i=2,75>74 pop→result[1]=1,push 2; i=3,71<75 push 3; i=4,69<71 push 4; i=5,72>69 pop→result[4]=1,72>71 pop→result[3]=2; push 5 → `[1,1,4,2,1,0]` ✓

**Problem:** Given an array of daily temperatures, return an array where `result[i]` is the number of days until a warmer temperature. If no future warmer day exists, use 0.

**Pattern:** Monotonic decreasing stack of indices. When we find a warmer day, resolve all colder days waiting in the stack.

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

**Complexity:** O(n) — each index pushed and popped at most once.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Next Greater Element I | Easy | Return values not day count; look up from a second array |
| Next Greater Element II | Medium | Circular array — iterate twice with modulo indexing |
| Online Stock Span | Medium | Days since last price ≥ current (backward span, not forward) |
| Largest Rectangle in Histogram | Hard | Monotonic increasing stack — pop on smaller element |

---

## Car Fleet

> **U:** All cars same target; return int count of fleets; cars start at distinct positions; speed > 0; a faster car behind a slower one merges (forms one fleet).
> **M:** "Process closest-to-target first, track fleet formation" → Sort descending by position + monotonic stack of arrival times (O(n log n))
> **R:** target=12, pos=[10,8], speed=[2,4]: times=[1.0,1.0] sorted desc by pos → stack: push 1.0; 1.0≤1.0 merge (no push) → size=1 fleet ✓ · Edge: single car → 1 fleet ✓

**Problem:** Cars driving toward a target. A faster car behind a slower car catches up and forms one fleet. Return the number of fleets that arrive at the target.

**Approach:** Sort by position (descending = closest to target first). Push time-to-target. If current car's time ≤ stack top, it merges (absorbed by the fleet ahead).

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

**Complexity:** O(n log n) for the sort; O(n) space for the stack.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Merge Intervals | Medium | Merge overlapping ranges, not speed-based fleets |
| Meeting Rooms II | Medium | Min-heap of end times to count concurrent meetings |
| Minimum Number of Arrows to Burst Balloons | Medium | Greedy interval coverage — no speed concept |
| Task Scheduler | Medium | Greedy scheduling with cooldown, not positional merging |

---

## Largest Rectangle in Histogram (Hard)

> **U:** Array of non-negative bar heights; return max rectangle area; all bars width=1; heights[i] ≥ 0; can include 0-height bars.
> **M:** "Nearest smaller element on both sides determines rectangle width" → Monotonic increasing stack of [startIndex, height]; calculate area on pop (O(n))
> **R:** Trace `[2,1,5,6,2,3]`: push [0,2]; i=1,1<2 pop→area=2×1=2,push [0,1]; i=2 push [2,5]; i=3 push [3,6]; i=4,2<6 pop→area=6×1=6,2<5 pop→area=5×2=10,push [2,2]; i=5 push [5,3]; end: 3×1=3,2×4=8,1×6=6 → max=`10` ✓

**Problem:** Given an array of bar heights (each width 1), find the area of the largest rectangle that can be formed using contiguous bars in the histogram.

**Approach:** Monotonic increasing stack. When a shorter bar is found, calculate rectangle area for all taller bars in the stack.

```java
public int largestRectangleArea(int[] heights) {
    Deque<int[]> stack = new ArrayDeque<>();  // [index, height]
    int maxArea = 0;
    for (int i = 0; i < heights.length; i++) {
        int start = i;
        while (!stack.isEmpty() && stack.peek()[1] > heights[i]) {
            int[] top = stack.pop();
            maxArea = Math.max(maxArea, top[1] * (i - top[0]));
            start = top[0];  // new bar can extend back to where taller bar started
        }
        stack.push(new int[]{start, heights[i]});
    }
    for (int[] entry : stack) {
        maxArea = Math.max(maxArea, entry[1] * (heights.length - entry[0]));
    }
    return maxArea;
}
```

**Key insight:** A bar's maximum width extends as far left as it can before hitting a shorter bar.

**Complexity:** O(n) time — each bar pushed and popped at most once. O(n) space for the stack.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Maximal Rectangle | Hard | Extend to 2D grid — apply histogram logic row by row |
| Trapping Rain Water | Hard | Water trapped between walls — different monotonic stack logic |
| Sum of Subarray Minimums | Medium | Sum all subarray minimums — same nearest-smaller-element idea |
| Container With Most Water | Medium | Two-pointer greedy, not monotonic stack |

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
