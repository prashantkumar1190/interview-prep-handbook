---
id: kth-smallest-element-in-a-bst
title: Kth Smallest Element in a BST
slug: /dsa/problems/kth-smallest-element-in-a-bst
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - trees
---

# Kth Smallest Element in a BST

## Problem

Given the root of a BST and an integer k, return the kth smallest value (1-indexed) among all node values in the tree.

## Approach

> **U:** BST property guaranteed; 1-based k; k ≤ tree size (assume valid input); return the value not the node.
> **M:** "BST operations" → inorder traversal (left→node→right) yields sorted ascending order; stop at kth visit (O(h+k))
> **R:** Trace `[3,1,4,null,2]`, k=1: inorder visits 1 first → count=1=k → return `1` ✓ · Edge: k=n (largest): full inorder traversal ✓; single node k=1 → that value ✓

**BST inorder traversal (left → root → right) gives sorted order.**

## Complexity

O(h + k) time, O(h) space.

## Solution

```java
int count = 0, result = 0;

public int kthSmallest(TreeNode root, int k) {
    inorder(root, k);
    return result;
}

private void inorder(TreeNode node, int k) {
    if (node == null) return;
    inorder(node.left, k);
    if (++count == k) { result = node.val; return; }
    inorder(node.right, k);
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in a BST | Easy | Reverse inorder (right→root→left) instead |
| Find Mode in Binary Search Tree | Easy | Inorder traversal to find most frequent value |
| All Elements in Two Binary Search Trees | Medium | Merge two sorted inorder sequences |
| Binary Search Tree Iterator | Medium | Lazily simulate inorder with an explicit stack |
