---
id: invert-binary-tree
title: Invert Binary Tree
slug: /dsa/problems/invert-binary-tree
track: dsa
prerequisites: []
minutes: 2
tags: []
difficulty: easy
patterns:
  - trees
---

# Invert Binary Tree

## Problem

Turn the binary tree rooted at `root` into its mirror image: at every node, the left and right children trade places. Return the root.

## Examples

**Example 1**

```input
root = [4,2,7,1,3,6,9]
```

```output
[4,7,2,9,6,3,1]
```

**Example 2**

```input
root = [2,1,3]
```

```output
[2,3,1]
```

## Constraints

- The number of nodes is in range [0, 100]
- −100 ≤ Node.val ≤ 100

## Approach

> **U:** General binary tree (not BST); return root of modified tree; null input → return null; modify in-place.
> **M:** "Tree structure naturally recursive" → DFS postorder: recurse both subtrees then swap children (O(n))
> **R:** Trace `[1,2,3]`: recurse to leaf 2→swap(null,null); recurse to leaf 3→swap(null,null); at root 1 swap(2,3)→1[3,2] ✓ · Edge: null → null ✓; single node → unchanged ✓

## Complexity

O(n) time, O(h) space (recursion stack).

## Solution

```java
public TreeNode invertTree(TreeNode root) {
    if (root == null) return null;
    TreeNode tmp = root.left;
    root.left = invertTree(root.right);
    root.right = invertTree(tmp);
    return root;
}
```

## Starter code

```java starter
class TreeNode {
    int val; TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    public TreeNode invertTree(TreeNode root) {

        return root;
    }

    public static void main(String[] args) {
        // Build tree: [4,2,7,1,3,6,9]
        TreeNode root = new TreeNode(4);
        root.left = new TreeNode(2); root.right = new TreeNode(7);
        root.left.left = new TreeNode(1); root.left.right = new TreeNode(3);
        root.right.left = new TreeNode(6); root.right.right = new TreeNode(9);
        new Solution().invertTree(root);
        System.out.println("root.left.val = " + root.left.val); // 7
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Symmetric Tree | Easy | Check if tree is a mirror of itself — compare left vs right subtrees |
| Same Tree | Easy | Compare two trees node-by-node instead of flipping one |
| Maximum Depth of Binary Tree | Easy | DFS but accumulate depth rather than swap children |
| Flatten Binary Tree to Linked List | Medium | Restructure in-place using preorder traversal instead of swapping |
