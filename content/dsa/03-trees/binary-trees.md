---
id: dsa-trees-binary-trees
title: Binary Trees
slug: /dsa/trees/binary-trees
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Binary Trees

## What It Is

A binary tree is a hierarchical data structure where each node has at most two children: left and right.

```
        1          ← root
       / \
      2   3
     / \   \
    4   5   6
```

**Terminology:**
- **Root:** top node (no parent)
- **Leaf:** node with no children
- **Height:** longest path from root to leaf
- **Depth:** distance from root to a node
- **Diameter:** longest path between any two nodes (may not pass through root)

---

## Node Definition

```java
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
    TreeNode(int val, TreeNode left, TreeNode right) {
        this.val = val; this.left = left; this.right = right;
    }
}
```

---

## Traversals

The four traversals — know all four, iterative and recursive:

```java
// INORDER: left → root → right  (sorted order for BST)
List<Integer> inorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    inorderHelper(root, result);
    return result;
}
void inorderHelper(TreeNode node, List<Integer> result) {
    if (node == null) return;
    inorderHelper(node.left, result);
    result.add(node.val);
    inorderHelper(node.right, result);
}

// PREORDER: root → left → right  (copy a tree, serialize)
List<Integer> preorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    preorderHelper(root, result);
    return result;
}
void preorderHelper(TreeNode node, List<Integer> result) {
    if (node == null) return;
    result.add(node.val);
    preorderHelper(node.left, result);
    preorderHelper(node.right, result);
}

// POSTORDER: left → right → root  (delete a tree, calculate sizes)
List<Integer> postorder(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    postorderHelper(root, result);
    return result;
}
void postorderHelper(TreeNode node, List<Integer> result) {
    if (node == null) return;
    postorderHelper(node.left, result);
    postorderHelper(node.right, result);
    result.add(node.val);
}

// LEVEL-ORDER (BFS): level by level
List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;
    Deque<TreeNode> queue = new ArrayDeque<>();
    queue.offer(root);
    while (!queue.isEmpty()) {
        List<Integer> level = new ArrayList<>();
        int size = queue.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null)  queue.offer(node.left);
            if (node.right != null) queue.offer(node.right);
        }
        result.add(level);
    }
    return result;
}
```

**Mnemonic:** Pre/In/Post refers to when you visit the **root** relative to its children.

---

## The DFS Thinking Framework

Most tree problems = **pick a traversal + decide what each node returns/receives**.

Ask yourself two questions before coding:

1. **What information do I need to pass DOWN to children?** (bounds, running sum, parent value)
2. **What information do I need to pass UP from children?** (height, count, max, bool)

```java
// Template: return something from each subtree
ReturnType solve(TreeNode node, /* params passed down */) {
    if (node == null) return baseCase;

    ReturnType leftResult  = solve(node.left,  /* updated params */);
    ReturnType rightResult = solve(node.right, /* updated params */);

    // combine leftResult, rightResult, node.val
    return somethingForParent;
}
```

---

## Core Problems

### Maximum Depth
```java
int maxDepth(TreeNode root) {
    if (root == null) return 0;
    return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}
```

### Diameter
Tricky: the longest path may not pass through root.

```java
int diameterOfBinaryTree(TreeNode root) {
    int[] diameter = {0};
    heightForDiameter(root, diameter);
    return diameter[0];
}

int heightForDiameter(TreeNode node, int[] diameter) {
    if (node == null) return 0;
    int l = heightForDiameter(node.left, diameter);
    int r = heightForDiameter(node.right, diameter);
    diameter[0] = Math.max(diameter[0], l + r);  // path through this node
    return 1 + Math.max(l, r);                    // height for parent
}
```

**Key insight:** track a global max inside the DFS. The diameter at each node is `left_height + right_height`.

### Balanced Binary Tree
```java
boolean isBalanced(TreeNode root) {
    return checkHeight(root) != -1;
}

int checkHeight(TreeNode node) {
    if (node == null) return 0;  // height of empty tree

    int l = checkHeight(node.left);
    int r = checkHeight(node.right);

    if (l == -1 || r == -1) return -1;      // already unbalanced below
    if (Math.abs(l - r) > 1) return -1;     // unbalanced here

    return 1 + Math.max(l, r);  // height
}
```

### Same Tree / Subtree
```java
boolean isSameTree(TreeNode p, TreeNode q) {
    if (p == null && q == null) return true;
    if (p == null || q == null) return false;
    return p.val == q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}

boolean isSubtree(TreeNode root, TreeNode subRoot) {
    if (root == null) return false;
    if (isSameTree(root, subRoot)) return true;
    return isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
}
```

### Binary Tree Maximum Path Sum
One of the harder tree problems. The path can go through any two nodes.

```java
int maxPathSum(TreeNode root) {
    int[] maxSum = {Integer.MIN_VALUE};
    maxGain(root, maxSum);
    return maxSum[0];
}

int maxGain(TreeNode node, int[] maxSum) {
    if (node == null) return 0;

    int leftGain  = Math.max(maxGain(node.left, maxSum), 0);   // ignore negative branches
    int rightGain = Math.max(maxGain(node.right, maxSum), 0);

    // Path through this node (can't turn here — goes up to parent)
    maxSum[0] = Math.max(maxSum[0], node.val + leftGain + rightGain);

    // Return best single path going up to parent
    return node.val + Math.max(leftGain, rightGain);
}
```

---

## Iterative DFS (Stack-Based)

Replace recursion with an explicit stack to avoid stack overflow on deep trees:

```java
// Iterative inorder
List<Integer> inorderIterative(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    Deque<TreeNode> stack = new ArrayDeque<>();
    TreeNode curr = root;
    while (curr != null || !stack.isEmpty()) {
        while (curr != null) {        // go as deep left as possible
            stack.push(curr);
            curr = curr.left;
        }
        curr = stack.pop();           // backtrack
        result.add(curr.val);
        curr = curr.right;            // explore right
    }
    return result;
}

// Iterative preorder (simpler)
List<Integer> preorderIterative(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    if (root == null) return result;
    Deque<TreeNode> stack = new ArrayDeque<>();
    stack.push(root);
    while (!stack.isEmpty()) {
        TreeNode node = stack.pop();
        result.add(node.val);
        if (node.right != null) stack.push(node.right);  // right first (LIFO)
        if (node.left != null)  stack.push(node.left);
    }
    return result;
}
```

---

## Serialize / Deserialize

```java
// Encode tree as string, reconstruct from string
String serialize(TreeNode root) {
    if (root == null) return "N";
    return root.val + "," + serialize(root.left) + "," + serialize(root.right);
}

TreeNode deserialize(String data) {
    Queue<String> vals = new LinkedList<>(Arrays.asList(data.split(",")));
    return buildTree(vals);
}

TreeNode buildTree(Queue<String> vals) {
    String val = vals.poll();
    if ("N".equals(val)) return null;
    TreeNode node = new TreeNode(Integer.parseInt(val));
    node.left  = buildTree(vals);
    node.right = buildTree(vals);
    return node;
}
```

---

## Practice Problems

| Problem | Technique | Complexity |
|---------|-----------|------------|
| Invert Binary Tree | DFS | O(n) |
| Maximum Depth | DFS | O(n) |
| Diameter of Binary Tree | DFS with global max | O(n) |
| Balanced Binary Tree | DFS returns height/-1 | O(n) |
| Same Tree / Subtree | DFS comparison | O(n), O(m·n) |
| Level Order Traversal | BFS | O(n) |
| Right Side View | BFS, last of each level | O(n) |
| Count Good Nodes | DFS passing max down | O(n) |
| Path Sum II | DFS with path tracking | O(n²) |
| Binary Tree Max Path Sum | DFS with global max | O(n) |
| Serialize / Deserialize | DFS with encoding | O(n) |
