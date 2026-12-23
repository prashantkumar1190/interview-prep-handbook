---
id: dsa-problem-sets-trees
title: Trees
slug: /dsa/problem-sets/trees
track: dsa
prerequisites: []
minutes: 21
tags: []
---

# Trees

## Core Concepts

```
       1          TreeNode structure:
      / \           class TreeNode {
     2   3            int val;
    / \               TreeNode left, right;
   4   5              TreeNode(int val) { this.val = val; }
                    }
```

**Two traversal strategies:**
- **DFS** (recursive or iterative with stack): preorder, inorder, postorder
- **BFS** (queue): level-order traversal

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Invert Binary Tree](../10-problems/invert-binary-tree.md) | Easy |
| [Maximum Depth of Binary Tree](../10-problems/maximum-depth-of-binary-tree.md) | Easy |
| [Diameter of Binary Tree](../10-problems/diameter-of-binary-tree.md) | Easy |
| [Balanced Binary Tree](../10-problems/balanced-binary-tree.md) | Easy |
| [Same Tree](../10-problems/same-tree.md) | Easy |
| [Subtree of Another Tree](../10-problems/subtree-of-another-tree.md) | Easy |
| [Lowest Common Ancestor of a BST](../10-problems/lowest-common-ancestor-of-a-bst.md) | Medium |
| [Binary Tree Level Order Traversal](../10-problems/binary-tree-level-order-traversal.md) | Medium |
| [Binary Tree Right Side View](../10-problems/binary-tree-right-side-view.md) | Medium |
| [Count Good Nodes in Binary Tree](../10-problems/count-good-nodes-in-binary-tree.md) | Medium |
| [Validate Binary Search Tree](../10-problems/validate-binary-search-tree.md) | Medium |
| [Kth Smallest Element in a BST](../10-problems/kth-smallest-element-in-a-bst.md) | Medium |
| [Construct Binary Tree from Preorder and Inorder Traversal](../10-problems/construct-binary-tree-from-preorder-and-inorder-traversal.md) | Medium |
| [Binary Tree Maximum Path Sum](../10-problems/binary-tree-maximum-path-sum.md) | Hard |
| [Serialize and Deserialize Binary Tree](../10-problems/serialize-and-deserialize-binary-tree.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"When would you use BFS over DFS for a tree?"*
   → BFS is better when: you need level-by-level processing (right side view, level order), shortest path (fewest edges), or the tree is very deep and you're worried about stack overflow. DFS is simpler for most recursive computations.

2. *"Validate BST — why do you need bounds instead of just checking left < node < right?"*
   → A node's right child must be greater than the node itself, BUT also greater than any ancestor above it. The bounds propagate the full constraint down the tree. Without them, you'd miss cases like a right child that's less than its grandparent.

3. *"Max Path Sum — why return only one side from the helper function?"*
   → Because a path in a tree must be contiguous — it can't branch left and right at two different nodes. The "branching through a node" (using both sides) only contributes to the global max at that node; the return value represents the best single-direction extension for the parent.

4. *"How would you do iterative inorder traversal (no recursion)?"*
   → Use an explicit stack. Push left children until null, then pop and visit, then move to right child. Classic stack-simulation of recursion.

5. *"Construct Binary Tree from Preorder + Inorder — what's the time complexity?"*
   → O(n²) if you use `indexOf` on each call. O(n) with a HashMap precomputing inorder indices. Always mention this optimization.

**Traversal complexity:**

| Traversal | Time | Space (best/worst) | Notes |
|---|---|---|---|
| DFS recursive | O(n) | O(h) / O(n) skewed | h = height |
| BFS level-order | O(n) | O(w) | w = max width of tree |
| Iterative DFS | O(n) | O(h) explicit stack | Avoids call stack overflow |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path Sum II | Medium | DFS collecting all root-to-leaf paths summing to target |
| Binary Tree Zigzag Level Order | Medium | BFS + alternate left/right direction per level |
| Populating Next Right Pointers | Medium | Level-order BFS or O(1) space trick using `next` pointers |
| Flatten Binary Tree to Linked List | Medium | Modify in-place: preorder traversal |
| Recover BST | Hard | Two nodes swapped — find them via inorder traversal |

---

## Pattern Recognition

```
"Compute property at each node"    → Post-order DFS (need children first)
"Check/validate tree property"     → Pass bounds/state down (pre-order)
"Level-by-level result"            → BFS with queue
"Path from root to leaf"           → DFS with running sum/path list
"BST operations"                   → Exploit left < node < right invariant
"Diameter/max path through node"   → Post-order: left height + right height
"Serialize/reconstruct"            → Preorder DFS with null markers
```
