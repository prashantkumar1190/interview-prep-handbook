---
id: evaluate-reverse-polish-notation
title: Evaluate Reverse Polish Notation
slug: /dsa/problems/evaluate-reverse-polish-notation
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - stack
---

# Evaluate Reverse Polish Notation

## Problem

Evaluate an arithmetic expression in Reverse Polish Notation. Tokens are integers or `+`, `-`, `*`, `/`. Division truncates toward zero.

## Approach

> **U:** Tokens are integers or `+`,`-`,`*`,`/`; integer division truncates toward zero; guaranteed valid expression; integers fit in 32-bit.
> **M:** "Evaluate expression with operators" → Operand stack; on operator pop two, compute, push result (O(n))
> **R:** Trace `["2","1","+","3","*"]`: push 2, push 1, `+` → pop(1,2) push 3, push 3, `*` → pop(3,3) push 9 → `9` ✓ · Edge: `-` and `/` are not commutative — pop b first, a second, compute a-b ✓

## Complexity

O(n) time, O(n) space — single pass through tokens, stack holds at most n/2 values.

## Solution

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

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Basic Calculator | Hard | Infix expression with parentheses and `+`/`-` — handle precedence |
| Basic Calculator II | Medium | Infix with all four operators, no parentheses |
| Decode String | Medium | Stack to expand `k[pattern]` — string not numeric |
| Simplify Path | Medium | Stack to resolve `../` components in a Unix path |
