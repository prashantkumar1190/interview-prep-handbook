---
id: diameter-of-binary-tree
title: Diameter of Binary Tree
slug: /dsa/problems/diameter-of-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Diameter of Binary Tree

## Problem

Given the root of a binary tree, return the length of the diameter — the longest path between any two nodes. The path may or may not pass through the root; length is measured in edges.

## Approach

> **U:** Diameter = longest path between any two nodes (may not pass through root); count edges not nodes; null root → 0.
> **M:** "Diameter/max path through node" → DFS postorder: track global max of left_height + right_height at each node (O(n))
> **R:** Trace `[1,2,3,4,5]`: height(4)=1, height(5)=1; at node 2: diameter=max(0,1+1)=2, return 2; height(3)=1; at root: 2+1=3 → `3` ✓ · Edge: null → 0 ✓; single node → 0 ✓

**Key insight:** Diameter through a node = `height(left) + height(right)`. The answer is the max of this across all nodes.

## Complexity

O(n) time, O(h) space.

## Solution

```java
int diameter = 0;

public int diameterOfBinaryTree(TreeNode root) {
    height(root);
    return diameter;
}

private int height(TreeNode node) {
    if (node == null) return 0;
    int left = height(node.left), right = height(node.right);
    diameter = Math.max(diameter, left + right);
    return 1 + Math.max(left, right);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Maximum Path Sum | Hard | Same shape (left+right at each node) but sums values, not counts edges |
| Longest Univalue Path | Medium | Only extend path when child value matches parent value |
| Maximum Depth of Binary Tree | Easy | Simpler version — just one side, no global max needed |
| Diameter of N-ary Tree | Medium | Same pattern extended to N children per node |
