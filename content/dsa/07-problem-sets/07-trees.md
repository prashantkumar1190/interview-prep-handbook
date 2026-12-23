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

## Invert Binary Tree

> **U:** General binary tree (not BST); return root of modified tree; null input → return null; modify in-place.
> **M:** "Tree structure naturally recursive" → DFS postorder: recurse both subtrees then swap children (O(n))
> **R:** Trace `[1,2,3]`: recurse to leaf 2→swap(null,null); recurse to leaf 3→swap(null,null); at root 1 swap(2,3)→1[3,2] ✓ · Edge: null → null ✓; single node → unchanged ✓

**Problem:** Given the root of a binary tree, invert (mirror) it and return the root. Each node's left and right children are swapped recursively.

```java
public TreeNode invertTree(TreeNode root) {
    if (root == null) return null;
    TreeNode tmp = root.left;
    root.left = invertTree(root.right);
    root.right = invertTree(tmp);
    return root;
}
```

**Complexity:** O(n) time, O(h) space (recursion stack).

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Symmetric Tree | Easy | Check if tree is a mirror of itself — compare left vs right subtrees |
| Same Tree | Easy | Compare two trees node-by-node instead of flipping one |
| Maximum Depth of Binary Tree | Easy | DFS but accumulate depth rather than swap children |
| Flatten Binary Tree to Linked List | Medium | Restructure in-place using preorder traversal instead of swapping |

---

## Maximum Depth of Binary Tree

> **U:** Depth = number of nodes on longest root-to-leaf path; null root → 0; confirm whether depth or height (same here).
> **M:** "Compute property at each node" → DFS postorder: depth = 1 + max(left, right) (O(n))
> **R:** Trace `[3,9,20,null,null,15,7]`: depth(15)=1, depth(7)=1, depth(20)=2, depth(9)=1, depth(3)=3 → `3` ✓ · Edge: null → 0 ✓; single node → 1 ✓

**Problem:** Given the root of a binary tree, return its maximum depth — the number of nodes along the longest path from root to any leaf node.

```java
public int maxDepth(TreeNode root) {
    if (root == null) return 0;
    return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Minimum Depth of Binary Tree | Easy | Minimum to a *leaf* — null child ≠ leaf, requires careful base case |
| Balanced Binary Tree | Easy | Check depth difference ≤ 1 at every node, not just root |
| Diameter of Binary Tree | Easy | Max path uses left+right height sum, not just one side |
| Count Nodes in Complete Binary Tree | Medium | O(log²n) using binary search on the last level |

---

## Diameter of Binary Tree

> **U:** Diameter = longest path between any two nodes (may not pass through root); count edges not nodes; null root → 0.
> **M:** "Diameter/max path through node" → DFS postorder: track global max of left_height + right_height at each node (O(n))
> **R:** Trace `[1,2,3,4,5]`: height(4)=1, height(5)=1; at node 2: diameter=max(0,1+1)=2, return 2; height(3)=1; at root: 2+1=3 → `3` ✓ · Edge: null → 0 ✓; single node → 0 ✓

**Problem:** Given the root of a binary tree, return the length of the diameter — the longest path between any two nodes. The path may or may not pass through the root; length is measured in edges.

**Key insight:** Diameter through a node = `height(left) + height(right)`. The answer is the max of this across all nodes.

```java
int diameter = 0;

public int diameterOfBinaryTree(TreeNode root) {
    height(root);
    return diameter;
}

private int height(TreeNode node) {
    if (node == null) return 0;
    int left = height(node.left), right = height(node.right);
    diameter = Math.max(diameter, left + right);
    return 1 + Math.max(left, right);
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Maximum Path Sum | Hard | Same shape (left+right at each node) but sums values, not counts edges |
| Longest Univalue Path | Medium | Only extend path when child value matches parent value |
| Maximum Depth of Binary Tree | Easy | Simpler version — just one side, no global max needed |
| Diameter of N-ary Tree | Medium | Same pattern extended to N children per node |

---

## Balanced Binary Tree

> **U:** Balanced means every node (not just root) has |left_height − right_height| ≤ 1; null → true; return boolean not height.
> **M:** "Check/validate tree property" → DFS returning height or −1 as "unbalanced" sentinel; avoids recomputing heights (O(n))
> **R:** Trace `[1,2,2,3,3,null,null,4,4]`: deep left subtree height=4, shallow right height=2; at some ancestor |4−2|=2>1 → return −1 → `false` ✓ · Edge: null → true ✓; perfectly balanced `[1,2,3]` → true ✓

**Problem:** Given the root of a binary tree, determine if it is height-balanced — meaning every node's left and right subtrees differ in height by no more than 1.

A tree is balanced if `|height(left) - height(right)| <= 1` for every node.

```java
public boolean isBalanced(TreeNode root) {
    return checkHeight(root) != -1;
}

private int checkHeight(TreeNode node) {
    if (node == null) return 0;
    int left = checkHeight(node.left);
    if (left == -1) return -1;
    int right = checkHeight(node.right);
    if (right == -1) return -1;
    if (Math.abs(left - right) > 1) return -1;
    return 1 + Math.max(left, right);
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Maximum Depth of Binary Tree | Easy | Compute height without the balance check |
| Diameter of Binary Tree | Easy | Use left+right height sum for diameter, not balance check |
| Validate Binary Search Tree | Medium | Same DFS-with-extra-state pattern, different invariant to check |
| Find Leaves of Binary Tree | Medium | Remove leaves layer by layer — uses height as grouping key |

---

## Same Tree

> **U:** Same structure AND same node values; null == null is true; null ≠ non-null; values can be negative.
> **M:** "Tree structure naturally recursive" → DFS structural comparison: null-null ✓, null-nonNull ✗, compare vals then recurse both sides (O(n))
> **R:** Trace `[1,2,3]` vs `[1,2,3]`: 1==1✓; left 2==2✓; leaves match; right 3==3✓; leaves match → `true` ✓ · Edge: `[1]` vs `[1,null,2]`: at right null≠2 → false ✓

**Problem:** Given the roots of two binary trees, return true if they are structurally identical and all corresponding nodes have the same value.

```java
public boolean isSameTree(TreeNode p, TreeNode q) {
    if (p == null && q == null) return true;
    if (p == null || q == null || p.val != q.val) return false;
    return isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Subtree of Another Tree | Easy | Same Tree as subroutine — call it at every node of a larger tree |
| Symmetric Tree | Easy | Compare tree with its own mirror instead of two separate trees |
| Leaf-Similar Trees | Easy | Only compare leaf sequences, not full structure |
| Find a Corresponding Node of a Binary Tree in a Clone | Easy | Traverse two trees in lockstep to locate a matching node |

---

## Subtree of Another Tree

> **U:** subRoot must match an entire subtree exactly (structure + all values); null subRoot → clarify (usually true); null root but non-null subRoot → false.
> **M:** "Tree structure naturally recursive" → DFS on root: at each node call isSameTree(node, subRoot); O(m·n) where m, n are tree sizes
> **R:** Trace root=`[3,4,5,1,2]`, sub=`[4,1,2]`: at root 3: isSameTree(3,4)→false; go left to 4: isSameTree(4,4)→check 1==1✓,2==2✓ → `true` ✓ · Edge: subRoot=null → true ✓; identical trees → true ✓

**Problem:** Given the roots of two binary trees `root` and `subRoot`, return true if there is a subtree of `root` with the same structure and node values as `subRoot`.

```java
public boolean isSubtree(TreeNode root, TreeNode subRoot) {
    if (root == null) return false;
    if (isSameTree(root, subRoot)) return true;
    return isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
}
```

**Complexity:** O(m·n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Same Tree | Easy | The isSameTree subroutine used here |
| Count Univalue Subtrees | Medium | Count subtrees where all nodes share the same value |
| Binary Tree Tilt | Easy | Compute sum differences subtree-by-subtree |
| Find Duplicate Subtrees | Medium | Serialize each subtree and use a HashMap to find duplicates |

---

## Lowest Common Ancestor of a BST

> **U:** It's a BST — exploit sorted property; both p and q guaranteed in tree; a node is an ancestor of itself; return node not value.
> **M:** "BST operations — exploit left < node < right" → iterative: if both values < root go left, both > root go right, else root is LCA (O(h))
> **R:** Trace `[6,2,8,0,4,7,9]`, p=2, q=8: root=6, min=2,max=8 — 6 is in [2,8] → return node(6) ✓ · Edge: p=2, q=4: root=6>4 go left; root=2==min → return node(2) ✓

**Problem:** Given the root of a BST and two nodes p and q that exist in the tree, find and return their lowest common ancestor (the deepest node that is an ancestor of both).

**BST property:** if both nodes < root, go left; if both > root, go right; otherwise root is the LCA.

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

**Complexity:** O(h) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Lowest Common Ancestor of a Binary Tree | Medium | General tree — can't use BST property; DFS tracking both p and q |
| LCA of Deepest Leaves | Medium | LCA of all deepest leaves simultaneously |
| Smallest Common Region | Medium | LCA analog on a region hierarchy using string maps |
| Step-By-Step Directions From a Binary Tree Node to Another | Medium | Find LCA then build path from each node to LCA |

---

## Binary Tree Level Order Traversal

> **U:** Return list of lists (each inner list = one level, left-to-right); null root → empty list; not flat — must be grouped by level.
> **M:** "Level-by-level result" → BFS with queue; snapshot queue size before processing each level (O(n))
> **R:** Trace `[3,9,20,null,null,15,7]`: q=[3]; level=[3]; q=[9,20]; level=[9,20]; q=[15,7]; level=[15,7] → `[[3],[9,20],[15,7]]` ✓ · Edge: null → [] ✓; single node → [[val]] ✓

**Problem:** Given the root of a binary tree, return the level-order traversal of its node values as a list of lists, where each inner list contains values at the same depth from left to right.

```java
public List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> q = new LinkedList<>();
    q.offer(root);
    while (!q.isEmpty()) {
        List<Integer> level = new ArrayList<>();
        int size = q.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = q.poll();
            level.add(node.val);
            if (node.left != null) q.offer(node.left);
            if (node.right != null) q.offer(node.right);
        }
        result.add(level);
    }
    return result;
}
```

**Complexity:** O(n) time, O(w) space where w = max width.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Zigzag Level Order | Medium | Alternate left-to-right and right-to-left direction per level |
| Binary Tree Right Side View | Medium | Only keep last node at each BFS level |
| Average of Levels in Binary Tree | Easy | Aggregate values per level instead of collecting them |
| Populating Next Right Pointers | Medium | Level-order but link nodes instead of collecting values |

---

## Binary Tree Right Side View

> **U:** Right side view = last visible node at each depth from the right; not just rightmost child (a left subtree node may be visible if right subtree is shorter); return list of values top-to-bottom.
> **M:** "Level-by-level result" → BFS; at each level record the last node polled (O(n))
> **R:** Trace `[1,2,3,null,5]`: level 0: last=1; level 1: nodes=[2,3], last=3; level 2: nodes=[5], last=5 → `[1,3,5]` ✓ · Edge: null → [] ✓; left-only tree `[1,2]` → [1,2] ✓

**Problem:** Given the root of a binary tree, imagine standing to its right. Return the values of nodes visible from the right side, ordered from top to bottom.

**BFS level order — take the last node at each level.**

```java
public List<Integer> rightSideView(TreeNode root) {
    List<Integer> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> q = new LinkedList<>();
    q.offer(root);
    while (!q.isEmpty()) {
        int size = q.size();
        for (int i = 0; i < size; i++) {
            TreeNode node = q.poll();
            if (i == size - 1) result.add(node.val);
            if (node.left != null) q.offer(node.left);
            if (node.right != null) q.offer(node.right);
        }
    }
    return result;
}
```

**Complexity:** O(n) time, O(w) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Binary Tree Left Side View | Easy | Same BFS pattern — take first node per level instead of last |
| Binary Tree Level Order Traversal | Medium | Collect all nodes per level, not just one |
| Binary Tree Zigzag Level Order | Medium | Alternate which end you read per level |
| Deepest Leaves Sum | Medium | Sum only the deepest level (similar BFS — track last level sum) |

---

## Count Good Nodes in Binary Tree

> **U:** "Good" = no value on path from root to this node is greater than it; root is always good; return integer count; general binary tree (not BST); values can be negative.
> **M:** "Pass state down" → DFS preorder passing max-so-far; count node if node.val >= maxSoFar (O(n))
> **R:** Trace `[3,1,4,3,null,1,5]`: dfs(3,MIN)→good, max=3; dfs(1,3)→1<3 not good; dfs(3,3)→good; dfs(4,3)→good; dfs(1,4)→not good; dfs(5,4)→good → `4` ✓ · Edge: single node → 1 ✓; all decreasing path → only root is good ✓

**Problem:** Given the root of a binary tree, return the count of "good" nodes — nodes where no node on the path from root to them has a value greater than theirs.

A node is "good" if no node on the path from root to it has a greater value.

```java
public int goodNodes(TreeNode root) {
    return dfs(root, Integer.MIN_VALUE);
}

private int dfs(TreeNode node, int maxSoFar) {
    if (node == null) return 0;
    int count = node.val >= maxSoFar ? 1 : 0;
    int newMax = Math.max(maxSoFar, node.val);
    return count + dfs(node.left, newMax) + dfs(node.right, newMax);
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Path Sum | Easy | Check if any root-to-leaf path sums to target — pass remaining sum down |
| Path Sum II | Medium | Collect all such paths into a list |
| Pseudo-Palindromic Paths in a Binary Tree | Medium | Pass bitmask of odd-count digits instead of a running max |
| Longest Univalue Path | Medium | Pass parent value down and extend streak only when values match |

---

## Validate Binary Search Tree

> **U:** BST means ALL left descendants < node < ALL right descendants (not just direct children); duplicates not allowed; `Integer.MIN/MAX_VALUE` can be node values — use `long` bounds.
> **M:** "Check/validate tree property" → DFS passing (min, max) bounds; use Long to handle Integer extreme values as valid node values (O(n))
> **R:** Trace `[5,1,4,null,null,3,6]`: validate(5,LONG_MIN,LONG_MAX)✓; validate(1,LONG_MIN,5)✓; validate(4,5,LONG_MAX)→4≤5 fail → `false` ✓ · Edge: single node → true ✓; node val = Integer.MIN_VALUE → Long bounds handle it ✓

**Problem:** Given the root of a binary tree, determine if it is a valid binary search tree — where every node's left subtree contains only values strictly less than the node, and the right subtree only values strictly greater.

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

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Recover Binary Search Tree | Medium | Two nodes are swapped — find them via inorder traversal |
| Kth Smallest Element in a BST | Medium | Valid BST assumed — exploit inorder = sorted order |
| Convert Sorted Array to BST | Easy | Build a valid BST from sorted input |
| Largest BST Subtree | Medium | Find the largest subtree that satisfies BST property |

---

## Kth Smallest Element in a BST

> **U:** BST property guaranteed; 1-based k; k ≤ tree size (assume valid input); return the value not the node.
> **M:** "BST operations" → inorder traversal (left→node→right) yields sorted ascending order; stop at kth visit (O(h+k))
> **R:** Trace `[3,1,4,null,2]`, k=1: inorder visits 1 first → count=1=k → return `1` ✓ · Edge: k=n (largest): full inorder traversal ✓; single node k=1 → that value ✓

**Problem:** Given the root of a BST and an integer k, return the kth smallest value (1-indexed) among all node values in the tree.

**BST inorder traversal (left → root → right) gives sorted order.**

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

**Complexity:** O(h + k) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in a BST | Easy | Reverse inorder (right→root→left) instead |
| Find Mode in Binary Search Tree | Easy | Inorder traversal to find most frequent value |
| All Elements in Two Binary Search Trees | Medium | Merge two sorted inorder sequences |
| Binary Search Tree Iterator | Medium | Lazily simulate inorder with an explicit stack |

---

## Binary Tree Maximum Path Sum (Hard)

> **U:** Path = any sequence of connected nodes (need not pass through root or be root-to-leaf); each node used at most once; path must have ≥ 1 node; node values can be negative.
> **M:** "Diameter/max path through node" → DFS postorder: at each node compute max gain using left+right, update global max, return max one-sided gain to parent (O(n))
> **R:** Trace `[-10,9,20,null,null,15,7]`: gain(15)=15, gain(7)=7; at 20: maxSum=20+15+7=42, return 20+15=35; gain(9)=9; at -10: -10+9+35=34<42; maxSum=42 → `42` ✓ · Edge: all negative `[-3,-2,-1]` → returns max single node (-1) ✓

**Problem:** Given the root of a binary tree where node values can be negative, find the maximum sum of any path. A path is any sequence of nodes where each pair of adjacent nodes has an edge, and no node is used more than once.

**At each node:** a path can go left-only, right-only, both (through the node), or just the node itself.

```java
int maxSum = Integer.MIN_VALUE;

public int maxPathSum(TreeNode root) {
    gain(root);
    return maxSum;
}

private int gain(TreeNode node) {
    if (node == null) return 0;
    int leftGain = Math.max(gain(node.left), 0);
    int rightGain = Math.max(gain(node.right), 0);
    maxSum = Math.max(maxSum, node.val + leftGain + rightGain);
    return node.val + Math.max(leftGain, rightGain);  // can only return one side
}
```

**Complexity:** O(n) time, O(h) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Diameter of Binary Tree | Easy | Same shape (left+right at each node) but counts edges, not sums values |
| Path Sum II | Medium | Collect root-to-leaf paths with a target sum (always through root) |
| Longest Univalue Path | Medium | Count path length (edges) where all values are equal |
| Maximum Sum BST in Binary Tree | Hard | Find the subtree that is a valid BST with maximum node sum |

---

## Serialize and Deserialize Binary Tree (Hard)

> **U:** Must handle any binary tree (not BST or balanced); serialize to a string and reconstruct exactly; null nodes must be represented; no built-in serialization; your choice of format.
> **M:** "Serialize/reconstruct" → preorder DFS with "N" for nulls; preorder + null-markers uniquely determine the tree (O(n))
> **R:** Trace `[1,2,3]`: serialize→"1,2,N,N,3,N,N,"; deserialize idx=0→node(1); idx=1→node(2); idx=2→N (left=null); idx=3→N (right=null); idx=4→node(3); idx=5,6→nulls → reconstructs `[1,2,3]` ✓ · Edge: null root → "N," → deserialize → null ✓

**Problem:** Design an algorithm to serialize a binary tree to a string and deserialize that string back to the original tree structure. There is no restriction on the format — you just need to be able to reconstruct the exact same tree.

**Use preorder with `"N"` for null nodes.**

```java
public String serialize(TreeNode root) {
    StringBuilder sb = new StringBuilder();
    serializeDFS(root, sb);
    return sb.toString();
}

private void serializeDFS(TreeNode node, StringBuilder sb) {
    if (node == null) { sb.append("N,"); return; }
    sb.append(node.val).append(",");
    serializeDFS(node.left, sb);
    serializeDFS(node.right, sb);
}

int idx = 0;
String[] tokens;

public TreeNode deserialize(String data) {
    tokens = data.split(",");
    idx = 0;
    return deserializeDFS();
}

private TreeNode deserializeDFS() {
    if (tokens[idx].equals("N")) { idx++; return null; }
    TreeNode node = new TreeNode(Integer.parseInt(tokens[idx++]));
    node.left = deserializeDFS();
    node.right = deserializeDFS();
    return node;
}
```

**Complexity:** O(n) time, O(n) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Serialize and Deserialize BST | Medium | BST — encode more compactly using BST property (no null markers needed) |
| Find Duplicate Subtrees | Medium | Serialize subtrees as keys to find duplicates |
| Encode N-ary Tree to Binary Tree | Hard | Encode N children into left-child/right-sibling structure |
| Construct Binary Tree from Preorder and Inorder Traversal | Medium | Reconstruct without null markers using two traversal sequences |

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
