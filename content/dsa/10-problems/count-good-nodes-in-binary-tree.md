---
id: count-good-nodes-in-binary-tree
title: Count Good Nodes in Binary Tree
slug: /dsa/problems/count-good-nodes-in-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - trees
---

# Count Good Nodes in Binary Tree

## Problem

Given the root of a binary tree, return the count of "good" nodes — nodes where no node on the path from root to them has a value greater than theirs.

## Approach

> **U:** "Good" = no value on path from root to this node is greater than it; root is always good; return integer count; general binary tree (not BST); values can be negative.
> **M:** "Pass state down" → DFS preorder passing max-so-far; count node if node.val >= maxSoFar (O(n))
> **R:** Trace `[3,1,4,3,null,1,5]`: dfs(3,MIN)→good, max=3; dfs(1,3)→1<3 not good; dfs(3,3)→good; dfs(4,3)→good; dfs(1,4)→not good; dfs(5,4)→good → `4` ✓ · Edge: single node → 1 ✓; all decreasing path → only root is good ✓

A node is "good" if no node on the path from root to it has a greater value.

## Complexity

O(n) time, O(h) space.

## Solution

```java
public int goodNodes(TreeNode root) {
    return dfs(root, Integer.MIN_VALUE);
}

private int dfs(TreeNode node, int maxSoFar) {
    if (node == null) return 0;
    int count = node.val >= maxSoFar ? 1 : 0;
    int newMax = Math.max(maxSoFar, node.val);
    return count + dfs(node.left, newMax) + dfs(node.right, newMax);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path Sum | Easy | Check if any root-to-leaf path sums to target — pass remaining sum down |
| Path Sum II | Medium | Collect all such paths into a list |
| Pseudo-Palindromic Paths in a Binary Tree | Medium | Pass bitmask of odd-count digits instead of a running max |
| Longest Univalue Path | Medium | Pass parent value down and extend streak only when values match |
