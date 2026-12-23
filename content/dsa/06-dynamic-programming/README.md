---
id: dsa-dynamic-programming-overview
title: Module 06 — Dynamic Programming
slug: /dsa/dynamic-programming/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 06 — Dynamic Programming

## What Makes a Problem DP

1. **Optimal substructure** — optimal solution contains optimal solutions to subproblems
2. **Overlapping subproblems** — same subproblems solved repeatedly

If both apply → DP. If only #1 applies → Greedy.

## Approaches

**Top-down (memoization):** recursive + cache  
**Bottom-up (tabulation):** iterative, fill table from base cases up

Start top-down — it's easier to reason about. Optimize to bottom-up if needed.

## Common Patterns

### 1D DP
- State: `dp[i]` = answer for first i elements
- Climbing Stairs, House Robber, Jump Game, Coin Change

### 2D DP
- State: `dp[i][j]` = answer for subproblem (i, j)
- Longest Common Subsequence, Edit Distance, Unique Paths

### Knapsack
- 0/1 Knapsack: take or skip each item
- Unbounded: can reuse items
- Partition Equal Subset Sum, Target Sum, Coin Change

### Interval DP
- State: `dp[i][j]` = answer for interval [i, j]
- Matrix Chain Multiplication, Burst Balloons

### State Machine DP
- Track state transitions explicitly
- Best Time to Buy/Sell Stock (all variants), Regular Expression Matching

## Key Questions

- What is the state? (what do I need to know at each step?)
- What is the transition? (how does dp[i] depend on previous states?)
- What is the base case?

## Practice Problems (by pattern)

**1D:** Climbing Stairs, Coin Change, Word Break, Decode Ways  
**2D:** Unique Paths, Minimum Path Sum, LCS, Edit Distance  
**Knapsack:** Partition Equal Subset Sum, Target Sum  
**Interval:** Burst Balloons, Palindromic Substrings  
**State machine:** Best Time to Buy and Sell Stock I–IV
