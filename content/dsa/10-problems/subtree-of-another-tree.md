---
id: subtree-of-another-tree
title: Subtree of Another Tree
slug: /dsa/problems/subtree-of-another-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Subtree of Another Tree

## Problem

Given the roots of two binary trees `root` and `subRoot`, return true if there is a subtree of `root` with the same structure and node values as `subRoot`.

## Approach

> **U:** subRoot must match an entire subtree exactly (structure + all values); null subRoot → clarify (usually true); null root but non-null subRoot → false.
> **M:** "Tree structure naturally recursive" → DFS on root: at each node call isSameTree(node, subRoot); O(m·n) where m, n are tree sizes
> **R:** Trace root=`[3,4,5,1,2]`, sub=`[4,1,2]`: at root 3: isSameTree(3,4)→false; go left to 4: isSameTree(4,4)→check 1==1✓,2==2✓ → `true` ✓ · Edge: subRoot=null → true ✓; identical trees → true ✓

## Complexity

O(m·n) time, O(h) space.

## Solution

```java
public boolean isSubtree(TreeNode root, TreeNode subRoot) {
    if (root == null) return false;
    if (isSameTree(root, subRoot)) return true;
    return isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Same Tree | Easy | The isSameTree subroutine used here |
| Count Univalue Subtrees | Medium | Count subtrees where all nodes share the same value |
| Binary Tree Tilt | Easy | Compute sum differences subtree-by-subtree |
| Find Duplicate Subtrees | Medium | Serialize each subtree and use a HashMap to find duplicates |
