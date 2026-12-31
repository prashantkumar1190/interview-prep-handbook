---
id: binary-tree-maximum-path-sum
title: Binary Tree Maximum Path Sum
slug: /dsa/problems/binary-tree-maximum-path-sum
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: hard
patterns:
  - trees
---

# Binary Tree Maximum Path Sum

## Problem

Given the root of a binary tree where node values can be negative, find the maximum sum of any path. A path is any sequence of nodes where each pair of adjacent nodes has an edge, and no node is used more than once.

## Approach

> **U:** Path = any sequence of connected nodes (need not pass through root or be root-to-leaf); each node used at most once; path must have ≥ 1 node; node values can be negative.
> **M:** "Diameter/max path through node" → DFS postorder: at each node compute max gain using left+right, update global max, return max one-sided gain to parent (O(n))
> **R:** Trace `[-10,9,20,null,null,15,7]`: gain(15)=15, gain(7)=7; at 20: maxSum=20+15+7=42, return 20+15=35; gain(9)=9; at -10: -10+9+35=34<42; maxSum=42 → `42` ✓ · Edge: all negative `[-3,-2,-1]` → returns max single node (-1) ✓

**At each node:** a path can go left-only, right-only, both (through the node), or just the node itself.

## Complexity

O(n) time, O(h) space.

## Solution

```java
int maxSum = Integer.MIN_VALUE;

public int maxPathSum(TreeNode root) {
    gain(root);
    return maxSum;
}

private int gain(TreeNode node) {
    if (node == null) return 0;
    int leftGain = Math.max(gain(node.left), 0);
    int rightGain = Math.max(gain(node.right), 0);
    maxSum = Math.max(maxSum, node.val + leftGain + rightGain);
    return node.val + Math.max(leftGain, rightGain);  // can only return one side
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Diameter of Binary Tree | Easy | Same shape (left+right at each node) but counts edges, not sums values |
| Path Sum II | Medium | Collect root-to-leaf paths with a target sum (always through root) |
| Longest Univalue Path | Medium | Count path length (edges) where all values are equal |
| Maximum Sum BST in Binary Tree | Hard | Find the subtree that is a valid BST with maximum node sum |
