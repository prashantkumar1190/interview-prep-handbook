---
id: dsa-linear-structures-stacks
title: Stacks
slug: /dsa/linear-structures/stacks
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Stacks

## What It Is

A stack is a **Last In, First Out (LIFO)** data structure. The last thing pushed is the first thing popped.

```
push(1) → [1]
push(2) → [1, 2]
push(3) → [1, 2, 3]
pop()   → 3   stack: [1, 2]
peek()  → 2   stack: [1, 2]
```

---

## Complexity

| Operation | Time |
|-----------|------|
| push | O(1) |
| pop | O(1) |
| peek (top) | O(1) |
| isEmpty | O(1) |

---

## Implementation in Java

Java's `ArrayDeque` (as a `Deque`) is the standard stack:
```java
Deque<Integer> stack = new ArrayDeque<>();
stack.push(x);       // push — O(1) amortized
stack.pop();         // pop — O(1)
stack.peek();        // peek — O(1)
stack.isEmpty();     // isEmpty
```

Linked list implementation (rarely needed):
```java
class Stack {
    private ListNode head;  // top of stack

    void push(int val) {
        ListNode node = new ListNode(val);
        node.next = head;
        head = node;
    }

    Integer pop() {
        if (head == null) return null;
        int val = head.val;
        head = head.next;
        return val;
    }
}
```

---

## When to Reach for a Stack

**LIFO structure in the problem.** Ask: "does the most recently seen thing determine what I do next?"

| Problem type | Why stack |
|-------------|-----------|
| Matching brackets | Most recent open bracket must match next close bracket |
| Undo/redo | Last action is first to undo |
| Expression evaluation | Operators apply to most recent operands |
| DFS (iterative) | Go deep, then backtrack = LIFO |
| "Next greater element" | When you pop, you've found the answer for that element |

---

## Core Pattern: Matching / Validity

```java
// Valid Parentheses — also works for brackets, braces
boolean isValid(String s) {
    Deque<Character> stack = new ArrayDeque<>();
    Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');

    for (char c : s.toCharArray()) {
        if (c == '(' || c == '[' || c == '{') {
            stack.push(c);
        } else {
            if (stack.isEmpty() || stack.peek() != pairs.get(c)) return false;
            stack.pop();
        }
    }

    return stack.isEmpty();
}
```

---

## Min Stack

Track the minimum at all times with O(1) min query:

```java
class MinStack {
    private Deque<int[]> stack = new ArrayDeque<>();  // [val, current_min] pairs

    void push(int val) {
        int minVal = stack.isEmpty() ? val : Math.min(val, stack.peek()[1]);
        stack.push(new int[]{val, minVal});
    }

    void pop() {
        stack.pop();
    }

    int top() {
        return stack.peek()[0];
    }

    int getMin() {
        return stack.peek()[1];
    }
}
```

**Insight:** store the minimum seen so far alongside each value. When you pop, the previous min is revealed.

---

## Expression Evaluation

```java
// Evaluate Reverse Polish Notation: ["2","1","+","3","*"] = 9
int evalRPN(String[] tokens) {
    Deque<Integer> stack = new ArrayDeque<>();

    for (String token : tokens) {
        switch (token) {
            case "+" -> { int b = stack.pop(), a = stack.pop(); stack.push(a + b); }
            case "-" -> { int b = stack.pop(), a = stack.pop(); stack.push(a - b); }
            case "*" -> { int b = stack.pop(), a = stack.pop(); stack.push(a * b); }
            case "/" -> { int b = stack.pop(), a = stack.pop(); stack.push((int)(a / (double) b)); }  // truncate toward zero
            default  -> stack.push(Integer.parseInt(token));
        }
    }

    return stack.peek();
}
```

---

## Generate Parentheses (Stack/Backtracking)

```java
// Generate all valid combinations of n pairs of parentheses
List<String> generateParentheses(int n) {
    List<String> result = new ArrayList<>();
    backtrack(result, new StringBuilder(), 0, 0, n);
    return result;
}

void backtrack(List<String> result, StringBuilder sb, int open, int close, int n) {
    if (sb.length() == 2 * n) {
        result.add(sb.toString());
        return;
    }
    if (open < n) {
        sb.append('(');
        backtrack(result, sb, open + 1, close, n);
        sb.deleteCharAt(sb.length() - 1);
    }
    if (close < open) {
        sb.append(')');
        backtrack(result, sb, open, close + 1, n);
        sb.deleteCharAt(sb.length() - 1);
    }
}
```

---

## Iterative DFS Using Stack

Replace recursion with explicit stack to avoid stack overflow on deep trees/graphs:

```java
// Binary tree DFS (iterative)
List<Integer> inorderIterative(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode curr = root;

    while (curr != null || !stack.isEmpty()) {
        while (curr != null) {
            stack.push(curr);
            curr = curr.left;      // go as deep left as possible
        }
        curr = stack.pop();        // backtrack
        result.add(curr.val);
        curr = curr.right;         // explore right subtree
    }

    return result;
}
```

---

## Java Specifics

```java
// Preferred: Deque<T> backed by ArrayDeque — LIFO via push/pop/peek
Deque<Integer> stack = new ArrayDeque<>();
stack.push(x);         // push to front (top of stack)
stack.pop();           // remove and return top — throws if empty
stack.peek();          // return top without removing — throws if empty
stack.isEmpty();       // O(1) check
stack.size();          // O(1) size

// Legacy: java.util.Stack — avoid (extends Vector, synchronized overhead)
// Use ArrayDeque instead

// When stack holds pairs: use int[] or a simple record
Deque<int[]> stack = new ArrayDeque<>();
stack.push(new int[]{val, minVal});
int[] top = stack.peek();  // top[0], top[1]

// Deque as both stack and queue:
stack.push(x);    // stack: pushes to front
stack.offer(x);   // queue: adds to back
stack.pop();      // stack: removes from front
stack.poll();     // queue: removes from front (returns null if empty)
```

## Pitfalls

**Pitfall 1: `Stack` class vs `ArrayDeque`**
```java
// AVOID — java.util.Stack is legacy and thread-synchronized (slow)
Stack<Integer> s = new Stack<>();

// PREFER — ArrayDeque is fast, non-synchronized
Deque<Integer> s = new ArrayDeque<>();
```

**Pitfall 2: `pop()` / `peek()` on empty stack throws**
```java
Deque<Integer> stack = new ArrayDeque<>();
stack.pop();   // NoSuchElementException — not null!

// Use pollFirst()/peekFirst() if you want null instead
stack.pollFirst();   // returns null if empty
stack.peekFirst();   // returns null if empty
```

**Pitfall 3: Character comparison in switch/map**
```java
// char is a primitive — Map.of() needs Character (boxed)
Map<Character, Character> pairs = Map.of(')', '(', ']', '[', '}', '{');
// pairs.get(c) works because char auto-boxes to Character for map lookup

// stack.peek() != pairs.get(c) compares Character objects — use .equals()
if (stack.isEmpty() || !stack.peek().equals(pairs.get(c))) return false;
```

**Pitfall 4: StringBuilder for backtracking, not String concatenation**
```java
// WRONG — creates new String object on each call, O(n²) total
backtrack(s + "(", open + 1, close, n);  // s is a String

// RIGHT — StringBuilder with explicit delete
sb.append('(');
backtrack(sb, open + 1, close, n);
sb.deleteCharAt(sb.length() - 1);  // undo
```

---

## Practice Problems

| Problem | Key Insight | Complexity |
|---------|-------------|------------|
| Valid Parentheses | Most recent open must match current close | O(n) |
| Min Stack | Store (val, current_min) pairs | O(1) all ops |
| Evaluate Reverse Polish Notation | Operands on stack, apply when operator seen | O(n) |
| Generate Parentheses | Backtracking with open/close count | O(4^n / √n) |
| Daily Temperatures | Monotonic stack — see monotonic.md | O(n) |
| Car Fleet | Monotonic stack on sorted positions | O(n log n) |
| Largest Rectangle in Histogram | Monotonic stack — see monotonic.md | O(n) |
| Decode String | Stack for nested structures | O(n) |
