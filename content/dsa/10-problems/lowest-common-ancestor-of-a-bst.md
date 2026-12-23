---
id: lowest-common-ancestor-of-a-bst
title: Lowest Common Ancestor of a BST
slug: /dsa/problems/lowest-common-ancestor-of-a-bst
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - trees
---

# Lowest Common Ancestor of a BST

## Problem

Given the root of a BST and two nodes p and q that exist in the tree, find and return their lowest common ancestor (the deepest node that is an ancestor of both).

## Approach

> **U:** It's a BST — exploit sorted property; both p and q guaranteed in tree; a node is an ancestor of itself; return node not value.
> **M:** "BST operations — exploit left < node < right" → iterative: if both values < root go left, both > root go right, else root is LCA (O(h))
> **R:** Trace `[6,2,8,0,4,7,9]`, p=2, q=8: root=6, min=2,max=8 — 6 is in [2,8] → return node(6) ✓ · Edge: p=2, q=4: root=6>4 go left; root=2==min → return node(2) ✓

**BST property:** if both nodes < root, go left; if both > root, go right; otherwise root is the LCA.

## Complexity

O(h) time, O(1) space.

## Solution

```java
public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
    int min = Math.min(p.val, q.val), max = Math.max(p.val, q.val);
    while (root != null) {
        if (root.val < min) root = root.right;
        else if (root.val > max) root = root.left;
        else return root;
    }
    return null;
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Lowest Common Ancestor of a Binary Tree | Medium | General tree — can't use BST property; DFS tracking both p and q |
| LCA of Deepest Leaves | Medium | LCA of all deepest leaves simultaneously |
| Smallest Common Region | Medium | LCA analog on a region hierarchy using string maps |
| Step-By-Step Directions From a Binary Tree Node to Another | Medium | Find LCA then build path from each node to LCA |
