---
id: valid-parentheses
title: Valid Parentheses
slug: /dsa/problems/valid-parentheses
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: easy
patterns:
  - stack
---

# Valid Parentheses

## Problem

The string `s` contains only the bracket characters `(`, `)`, `[`, `]`, `{` and `}`. It is valid when every opening bracket is closed by a bracket of the same kind, and brackets close in the reverse order they were opened (properly nested). Return whether `s` is valid.

## Examples

**Example 1**

```input
s = "()"
```

```output
true
```

**Example 2**

```input
s = "()[]{}"
```

```output
true
```

**Example 3**

```input
s = "(]"
```

```output
false
```

## Constraints

- 1 ≤ s.length ≤ 10⁴

## Hints

1. Push opening brackets onto a stack.
2. When you see a closing bracket, check if the top of the stack is the matching opener.
3. At the end, the stack must be empty for the string to be valid.

## Approach

> **U:** Only `()[]{}` chars; return bool; empty string → true; string of only openers → false; can s have other chars? (assume no)
> **M:** "Nested brackets / previous state" → Stack (push open, pop+verify on close) (O(n))
> **R:** Trace `"()[]{}"`: push (, pop match ✓; push [, pop match ✓; push {, pop match ✓; stack empty → `true` ✓ · Edge: `"]"` → stack empty on close → `false` ✓

## Complexity

O(n) time, O(n) space — each character pushed and popped at most once.

## Solution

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

## Starter code

```java starter
import java.util.*;

class Solution {
    public boolean isValid(String s) {

        return true;
    }

    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.isValid("()[]{}"));  // true
        System.out.println(sol.isValid("(]"));       // false
        System.out.println(sol.isValid("{[]}"));     // true
    }
}
```

## Follow-ups

- What if wildcards '*' can represent '(', ')', or empty? (LC 678)
- How would you validate HTML tags — same idea?

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Min Stack | Easy | Stack must also support `getMin()` in O(1) |
| Evaluate Reverse Polish Notation | Medium | Stack of numbers, not bracket pairs |
| Generate Parentheses | Medium | Generate all valid combos via backtracking — not validate |
| Longest Valid Parentheses | Hard | Longest valid substring — DP or stack with index tracking |
| Decode String | Medium | Stack-based decode of `k[pattern]` expressions |
