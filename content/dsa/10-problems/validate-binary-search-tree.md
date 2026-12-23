---
id: validate-binary-search-tree
title: Validate Binary Search Tree
slug: /dsa/problems/validate-binary-search-tree
track: dsa
prerequisites: []
minutes: 3
tags: []
difficulty: medium
patterns:
  - trees
---

# Validate Binary Search Tree

## Problem

Check whether the binary tree rooted at `root` is a binary search tree. In a BST, every value in a node's left subtree is strictly smaller than the node's value, every value in its right subtree is strictly larger, and the same holds at every node.

## Examples

**Example 1**

```input
root = [2,1,3]
```

```output
true
```

**Example 2**

```input
root = [5,1,4,null,null,3,6]
```

```output
false
```

Explanation: Root node 5 has right child 4 which is less than 5

## Constraints

- The number of nodes is in range [1, 10⁴]
- −2³¹ ≤ Node.val ≤ 2³¹ − 1

## Approach

> **U:** BST means ALL left descendants < node < ALL right descendants (not just direct children); duplicates not allowed; `Integer.MIN/MAX_VALUE` can be node values — use `long` bounds.
> **M:** "Check/validate tree property" → DFS passing (min, max) bounds; use Long to handle Integer extreme values as valid node values (O(n))
> **R:** Trace `[5,1,4,null,null,3,6]`: validate(5,LONG_MIN,LONG_MAX)✓; validate(1,LONG_MIN,5)✓; validate(4,5,LONG_MAX)→4≤5 fail → `false` ✓ · Edge: single node → true ✓; node val = Integer.MIN_VALUE → Long bounds handle it ✓

## Complexity

O(n) time, O(h) space.

## Solution

```java
public boolean isValidBST(TreeNode root) {
    return validate(root, Long.MIN_VALUE, Long.MAX_VALUE);
}

private boolean validate(TreeNode node, long min, long max) {
    if (node == null) return true;
    if (node.val <= min || node.val >= max) return false;
    return validate(node.left, min, node.val) && validate(node.right, node.val, max);
}
```

**Use `long` bounds to handle `Integer.MIN_VALUE` and `Integer.MAX_VALUE` as node values.**

## Starter code

```java starter
class TreeNode {
    int val; TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}

class Solution {
    public boolean isValidBST(TreeNode root) {
        return validate(root, Long.MIN_VALUE, Long.MAX_VALUE);
    }

    private boolean validate(TreeNode node, long min, long max) {
        // Fill in the recursive logic
        return true;
    }

    public static void main(String[] args) {
        Solution s = new Solution();
        TreeNode r1 = new TreeNode(2); r1.left = new TreeNode(1); r1.right = new TreeNode(3);
        System.out.println(s.isValidBST(r1)); // true
        TreeNode r2 = new TreeNode(5); r2.left = new TreeNode(1); r2.right = new TreeNode(4);
        r2.right.left = new TreeNode(3); r2.right.right = new TreeNode(6);
        System.out.println(s.isValidBST(r2)); // false
    }
}
```

## Similar problems

| Problem | Difficulty | Key Twist |
|---|---|---|
| Recover Binary Search Tree | Medium | Two nodes are swapped — find them via inorder traversal |
| Kth Smallest Element in a BST | Medium | Valid BST assumed — exploit inorder = sorted order |
| Convert Sorted Array to BST | Easy | Build a valid BST from sorted input |
| Largest BST Subtree | Medium | Find the largest subtree that satisfies BST property |
