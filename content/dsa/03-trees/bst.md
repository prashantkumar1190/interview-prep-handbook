---
id: dsa-trees-bst
title: Binary Search Trees (BST)
slug: /dsa/trees/bst
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Binary Search Trees (BST)

## What It Is

A BST is a binary tree where for every node:
- All values in the **left** subtree are **less than** the node's value
- All values in the **right** subtree are **greater than** the node's value

```
       8
      / \
     3   10
    / \    \
   1   6    14
      / \   /
     4   7 13
```

**Key property:** inorder traversal of a BST gives elements in sorted order.

---

## Complexity

| Operation | Balanced BST | Unbalanced (worst) |
|-----------|-------------|-------------------|
| Search | O(log n) | O(n) |
| Insert | O(log n) | O(n) |
| Delete | O(log n) | O(n) |
| Min / Max | O(log n) | O(n) |

Worst case happens when inserted in sorted order → tree becomes a linked list.

**Balanced BSTs** (AVL, Red-Black) self-balance to guarantee O(log n). You don't implement them in interviews — just understand they exist.

---

## Search in BST

```java
TreeNode searchBST(TreeNode root, int target) {
    if (root == null) return null;
    if (target == root.val) return root;
    else if (target < root.val) return searchBST(root.left, target);
    else return searchBST(root.right, target);
}
```

Iterative (more efficient — no call stack):
```java
TreeNode searchBST(TreeNode root, int target) {
    while (root != null) {
        if (target == root.val) return root;
        root = target < root.val ? root.left : root.right;
    }
    return null;
}
```

---

## Insert in BST

```java
TreeNode insertIntoBST(TreeNode root, int val) {
    if (root == null) return new TreeNode(val);
    if (val < root.val) root.left  = insertIntoBST(root.left, val);
    else                root.right = insertIntoBST(root.right, val);
    return root;
}
```

---

## Delete in BST

Three cases:
1. **Leaf node:** just remove it
2. **One child:** replace with that child
3. **Two children:** replace with inorder successor (smallest in right subtree)

```java
TreeNode deleteNode(TreeNode root, int key) {
    if (root == null) return null;

    if (key < root.val) {
        root.left  = deleteNode(root.left, key);
    } else if (key > root.val) {
        root.right = deleteNode(root.right, key);
    } else {   // found the node to delete
        if (root.left == null)  return root.right;
        if (root.right == null) return root.left;

        // Find inorder successor (leftmost in right subtree)
        TreeNode successor = root.right;
        while (successor.left != null) successor = successor.left;

        root.val   = successor.val;                        // replace value
        root.right = deleteNode(root.right, root.val);     // delete successor
    }

    return root;
}
```

---

## Validate a BST

The classic mistake: only checking `node.left.val < node.val`. This misses constraints from ancestors.

```java
// WRONG — doesn't check ancestor constraints
boolean isValidBSTWrong(TreeNode root) {
    if (root == null) return true;
    if (root.left != null && root.left.val >= root.val) return false;
    if (root.right != null && root.right.val <= root.val) return false;
    return isValidBSTWrong(root.left) && isValidBSTWrong(root.right);
}

// RIGHT — pass min and max bounds down
boolean isValidBST(TreeNode root, long minVal, long maxVal) {
    if (root == null) return true;
    if (root.val <= minVal || root.val >= maxVal) return false;
    return isValidBST(root.left,  minVal,   root.val) &&
           isValidBST(root.right, root.val, maxVal);
}
// Call as: isValidBST(root, Long.MIN_VALUE, Long.MAX_VALUE)
```

---

## Kth Smallest Element

Inorder traversal gives sorted order — stop at kth element:

```java
int kthSmallest(TreeNode root, int k) {
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode curr = root;
    int count = 0;

    while (curr != null || !stack.isEmpty()) {
        while (curr != null) {
            stack.push(curr);
            curr = curr.left;
        }
        curr = stack.pop();
        if (++count == k) return curr.val;
        curr = curr.right;
    }
    return -1;
}
```

---

## Lowest Common Ancestor (BST Version)

BST property makes this O(log n) instead of O(n):

```java
TreeNode lcaOfBST(TreeNode root, TreeNode p, TreeNode q) {
    if (p.val < root.val && q.val < root.val)
        return lcaOfBST(root.left, p, q);   // both in left subtree
    if (p.val > root.val && q.val > root.val)
        return lcaOfBST(root.right, p, q);  // both in right subtree
    return root;   // split point — this is the LCA
}
```

Iterative:
```java
TreeNode lcaOfBST(TreeNode root, TreeNode p, TreeNode q) {
    while (root != null) {
        if (p.val < root.val && q.val < root.val)
            root = root.left;
        else if (p.val > root.val && q.val > root.val)
            root = root.right;
        else
            return root;
    }
    return null;
}
```

---

## Convert Sorted Array to Balanced BST

```java
TreeNode sortedArrayToBST(int[] nums, int l, int r) {
    if (l > r) return null;
    int mid = l + (r - l) / 2;
    TreeNode root = new TreeNode(nums[mid]);
    root.left  = sortedArrayToBST(nums, l, mid - 1);
    root.right = sortedArrayToBST(nums, mid + 1, r);
    return root;
}
// Call as: sortedArrayToBST(nums, 0, nums.length - 1)
```

---

## BST vs Sorted Array

| Operation | BST (balanced) | Sorted Array |
|-----------|----------------|--------------|
| Search | O(log n) | O(log n) binary search |
| Insert | O(log n) | O(n) shift |
| Delete | O(log n) | O(n) shift |
| In-order traversal | O(n) | O(n) iterate |
| Min/Max | O(log n) | O(1) first/last |

BST wins when you need frequent insertions and deletions with fast search.

---

## Practice Problems

| Problem | Key Insight | Complexity |
|---------|-------------|------------|
| Validate BST | Pass min/max bounds | O(n) |
| Kth Smallest in BST | Inorder traversal | O(h+k) |
| LCA in BST | Use BST property | O(h) |
| Insert into BST | Recursive insert | O(h) |
| Delete in BST | 3-case deletion | O(h) |
| Sorted Array to BST | Mid = root, recurse | O(n) |
| BST Iterator | Iterative inorder with stack | O(h) avg |
