---
id: construct-binary-tree-from-preorder-and-inorder-traversal
title: Construct Binary Tree from Preorder and Inorder Traversal
slug: /dsa/problems/construct-binary-tree-from-preorder-and-inorder-traversal
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: medium
patterns:
  - trees
---

# Construct Binary Tree from Preorder and Inorder Traversal

## Problem

You get the preorder and inorder traversals of a binary tree whose values are all distinct. Rebuild the tree and return its root.

## Approach

> **U:** Two arrays of the same tree: its preorder and its inorder traversal; all values are unique; rebuild and return the root.
> **M:** "Preorder gives the root, inorder splits left from right" → recursive divide and conquer with a value → inorder index map (O(n))
> **R:** preorder `[3,9,20,15,7]`, inorder `[9,3,15,20,7]`: root 3 sits at inorder index 1 → left subtree is `[9]`, right is `[15,20,7]`; next preorder value 9 is the left root; 20 is the right root with children 15 and 7 ✓ · Edge: a single node → a leaf ✓

The first unused preorder value is always the root of the subtree being built. Its position in the inorder array splits that range into the left subtree (everything before it) and the right subtree (everything after). Build the left subtree first, because preorder lists all of the left subtree before the right. A map from value to inorder index makes each split O(1) instead of a linear search.

## Complexity

O(n) time, O(n) space for the map plus O(h) recursion depth.

## Solution

```java
private int pre = 0;
private Map<Integer, Integer> inIndex = new HashMap<>();

public TreeNode buildTree(int[] preorder, int[] inorder) {
    pre = 0;                 // reset: the instance may be reused
    inIndex.clear();
    for (int i = 0; i < inorder.length; i++) inIndex.put(inorder[i], i);
    return build(preorder, 0, inorder.length - 1);
}

private TreeNode build(int[] preorder, int lo, int hi) {   // inorder range [lo, hi]
    if (lo > hi) return null;
    TreeNode root = new TreeNode(preorder[pre++]);
    int mid = inIndex.get(root.val);
    root.left = build(preorder, lo, mid - 1);
    root.right = build(preorder, mid + 1, hi);
    return root;
}
```
