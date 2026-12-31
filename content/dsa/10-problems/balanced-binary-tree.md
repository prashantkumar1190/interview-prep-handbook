---
id: balanced-binary-tree
title: Balanced Binary Tree
slug: /dsa/problems/balanced-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Balanced Binary Tree

## Problem

Given the root of a binary tree, determine if it is height-balanced — meaning every node's left and right subtrees differ in height by no more than 1.

## Approach

> **U:** Balanced means every node (not just root) has |left_height − right_height| ≤ 1; null → true; return boolean not height.
> **M:** "Check/validate tree property" → DFS returning height or −1 as "unbalanced" sentinel; avoids recomputing heights (O(n))
> **R:** Trace `[1,2,2,3,3,null,null,4,4]`: deep left subtree height=4, shallow right height=2; at some ancestor |4−2|=2>1 → return −1 → `false` ✓ · Edge: null → true ✓; perfectly balanced `[1,2,3]` → true ✓

A tree is balanced if `|height(left) - height(right)| <= 1` for every node.

## Complexity

O(n) time, O(h) space.

## Solution

```java
public boolean isBalanced(TreeNode root) {
    return checkHeight(root) != -1;
}

private int checkHeight(TreeNode node) {
    if (node == null) return 0;
    int left = checkHeight(node.left);
    if (left == -1) return -1;
    int right = checkHeight(node.right);
    if (right == -1) return -1;
    if (Math.abs(left - right) > 1) return -1;
    return 1 + Math.max(left, right);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Maximum Depth of Binary Tree | Easy | Compute height without the balance check |
| Diameter of Binary Tree | Easy | Use left+right height sum for diameter, not balance check |
| Validate Binary Search Tree | Medium | Same DFS-with-extra-state pattern, different invariant to check |
| Find Leaves of Binary Tree | Medium | Remove leaves layer by layer — uses height as grouping key |
