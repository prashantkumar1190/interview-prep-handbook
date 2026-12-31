---
id: same-tree
title: Same Tree
slug: /dsa/problems/same-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Same Tree

## Problem

Given the roots of two binary trees, return true if they are structurally identical and all corresponding nodes have the same value.

## Approach

> **U:** Same structure AND same node values; null == null is true; null ≠ non-null; values can be negative.
> **M:** "Tree structure naturally recursive" → DFS structural comparison: null-null ✓, null-nonNull ✗, compare vals then recurse both sides (O(n))
> **R:** Trace `[1,2,3]` vs `[1,2,3]`: 1==1✓; left 2==2✓; leaves match; right 3==3✓; leaves match → `true` ✓ · Edge: `[1]` vs `[1,null,2]`: at right null≠2 → false ✓

## Complexity

O(n) time, O(h) space.

## Solution

```java
public boolean isSameTree(TreeNode p, TreeNode q) {
    if (p == null && q == null) return true;
    if (p == null || q == null || p.val != q.val) return false;
    return isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subtree of Another Tree | Easy | Same Tree as subroutine — call it at every node of a larger tree |
| Symmetric Tree | Easy | Compare tree with its own mirror instead of two separate trees |
| Leaf-Similar Trees | Easy | Only compare leaf sequences, not full structure |
| Find a Corresponding Node of a Binary Tree in a Clone | Easy | Traverse two trees in lockstep to locate a matching node |
