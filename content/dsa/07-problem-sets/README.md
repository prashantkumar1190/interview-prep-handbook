---
id: dsa-problem-sets-overview
title: Module 07 — Problem Sets
slug: /dsa/problem-sets/overview
track: dsa
prerequisites: []
minutes: 9
tags: []
---

# Module 07 — Problem Sets

This is the full Blind 75 list (the standard prep benchmark) plus selected extras per pattern. Do these after completing each module. Mark status as you go.

## Format

For each problem, write:
1. The pattern(s) used
2. Time and space complexity
3. What tripped you up

---

## Arrays & Hashing

- [ ] Two Sum — hash map O(n)
- [ ] Contains Duplicate — hash set O(n)
- [ ] Valid Anagram — char frequency map O(n)
- [ ] Group Anagrams — sorted key hash map O(n·k log k)
- [ ] Top K Frequent Elements — bucket sort or heap O(n log k)
- [ ] Product of Array Except Self — prefix + suffix pass O(n)
- [ ] Valid Sudoku — hash set per row/col/box O(1) since fixed 9×9
- [ ] Encode and Decode Strings — length prefix O(n)
- [ ] Longest Consecutive Sequence — hash set O(n)

## Two Pointers

- [ ] Valid Palindrome — two pointers inward O(n)
- [ ] Two Sum II (sorted input) — two pointers O(n)
- [ ] 3Sum — sort + two pointers O(n²)
- [ ] Container With Most Water — greedy two pointers O(n)
- [ ] Trapping Rain Water — two pointers (or monotonic stack) O(n)

## Sliding Window

- [ ] Best Time to Buy and Sell Stock — one-pass O(n)
- [ ] Longest Substring Without Repeating Characters — sliding window + hash map O(n)
- [ ] Longest Repeating Character Replacement — sliding window O(n)
- [ ] Permutation in String — fixed-size sliding window O(n)
- [ ] Minimum Window Substring — variable sliding window O(n) **hard**
- [ ] Sliding Window Maximum — monotonic deque O(n) **hard**

## Stack

- [ ] Valid Parentheses — stack O(n)
- [ ] Min Stack — two stacks or stack of (val, min) O(1) all ops
- [ ] Evaluate Reverse Polish Notation — stack O(n)
- [ ] Generate Parentheses — backtracking O(4^n / √n)
- [ ] Daily Temperatures — monotonic stack O(n)
- [ ] Car Fleet — monotonic stack O(n log n)
- [ ] Largest Rectangle in Histogram — monotonic stack O(n) **hard**

## Binary Search

- [ ] Binary Search — classic O(log n)
- [ ] Search a 2D Matrix — binary search on flattened index O(log(m·n))
- [ ] Koko Eating Bananas — binary search on answer space O(n log maxPiles)
- [ ] Find Minimum in Rotated Sorted Array — modified binary search O(log n)
- [ ] Search in Rotated Sorted Array — modified binary search O(log n)
- [ ] Time Based Key-Value Store — binary search on timestamps O(log n) per query
- [ ] Median of Two Sorted Arrays — binary search on partition O(log min(m,n)) **hard**

## Linked List

- [ ] Reverse Linked List — iterative pointer swap O(n)
- [ ] Merge Two Sorted Lists — iterative merge O(n+m)
- [ ] Reorder List — find middle + reverse + merge O(n)
- [ ] Remove Nth Node From End — two pointers (fast/slow) O(n)
- [ ] Copy List with Random Pointer — hash map of old→new O(n)
- [ ] Add Two Numbers — digit-by-digit traversal O(max(m,n))
- [ ] Find the Duplicate Number — Floyd's cycle detection O(n)
- [ ] LRU Cache — doubly linked list + hash map O(1) all ops
- [ ] Merge K Sorted Lists — heap O(n log k) **hard**
- [ ] Reverse Nodes in K-Group — recursion O(n) **hard**

## Trees

- [ ] Invert Binary Tree — DFS O(n)
- [ ] Maximum Depth of Binary Tree — DFS O(n)
- [ ] Diameter of Binary Tree — DFS, track max at each node O(n)
- [ ] Balanced Binary Tree — DFS with height check O(n)
- [ ] Same Tree — DFS comparison O(n)
- [ ] Subtree of Another Tree — DFS + same tree check O(m·n)
- [ ] Lowest Common Ancestor of BST — BST property O(h)
- [ ] Binary Tree Level Order Traversal — BFS O(n)
- [ ] Binary Tree Right Side View — BFS or DFS O(n)
- [ ] Count Good Nodes in Binary Tree — DFS with max-so-far O(n)
- [ ] Validate Binary Search Tree — DFS with min/max bounds O(n)
- [ ] Kth Smallest Element in BST — inorder DFS O(h+k)
- [ ] Construct Binary Tree from Preorder and Inorder — hash map + recursion O(n)
- [ ] Binary Tree Maximum Path Sum — DFS, track max gain O(n) **hard**
- [ ] Serialize and Deserialize Binary Tree — BFS or DFS O(n) **hard**

## Tries

- [ ] Implement Trie — TrieNode class O(n) insert/search
- [ ] Design Add and Search Words Data Structure — Trie + backtrack for `.` O(26^n) worst
- [ ] Word Search II — Trie + DFS backtracking O(m·n·4^L) **hard**

## Heap / Priority Queue

- [ ] Kth Largest Element in a Stream — min-heap of size k O(log k) per add
- [ ] Last Stone Weight — max-heap O(n log n)
- [ ] K Closest Points to Origin — max-heap of size k or sort O(n log k)
- [ ] Kth Largest Element in an Array — quickselect O(n) avg or heap O(n log k)
- [ ] Task Scheduler — greedy + count frequencies O(n)
- [ ] Design Twitter — heap for top-k feed, hash maps O(follows·log k) per getNews
- [ ] Find Median from Data Stream — two heaps (max-heap for lower, min-heap for upper) O(log n) add **hard**

## Backtracking

- [ ] Subsets — O(2^n)
- [ ] Combination Sum — O(2^target)
- [ ] Permutations — O(n!)
- [ ] Subsets II — with duplicates, sort first O(2^n)
- [ ] Combination Sum II — with duplicates O(2^n)
- [ ] Word Search — DFS backtracking O(m·n·4^L)
- [ ] Palindrome Partitioning — backtracking + DP O(n·2^n)
- [ ] Letter Combinations of a Phone Number — backtracking O(4^n)
- [ ] N-Queens — backtracking O(n!) **hard**

## Graphs

- [ ] Number of Islands — BFS or DFS O(m·n)
- [ ] Clone Graph — DFS + hash map O(V+E)
- [ ] Max Area of Island — DFS O(m·n)
- [ ] Pacific Atlantic Water Flow — multi-source BFS/DFS O(m·n)
- [ ] Surrounded Regions — BFS from edges O(m·n)
- [ ] Rotting Oranges — multi-source BFS O(m·n)
- [ ] Course Schedule — topological sort (cycle detection) O(V+E)
- [ ] Course Schedule II — topological sort with order O(V+E)
- [ ] Graph Valid Tree — Union-Find O(V+E)
- [ ] Number of Connected Components — Union-Find O(V+E)
- [ ] Redundant Connection — Union-Find O(n)
- [ ] Word Ladder — BFS O(M²·N) **hard**

## Advanced Graphs

- [ ] Reconstruct Itinerary — DFS + backtracking on edges **hard**
- [ ] Min Cost to Connect All Points — Prim's or Kruskal's O(n² log n)
- [ ] Network Delay Time — Dijkstra O((V+E) log V)
- [ ] Swim in Rising Water — Dijkstra / binary search + BFS O(n² log n) **hard**
- [ ] Alien Dictionary — topological sort on char dependency **hard**
- [ ] Cheapest Flights Within K Stops — Bellman-Ford with k limit O(k·E) **hard**

## 1D Dynamic Programming

- [ ] Climbing Stairs — DP O(n)
- [ ] Min Cost Climbing Stairs — DP O(n)
- [ ] House Robber — DP O(n)
- [ ] House Robber II — circular DP O(n)
- [ ] Longest Palindromic Substring — expand-around-center O(n²)
- [ ] Palindromic Substrings — count all, expand-around-center O(n²)
- [ ] Decode Ways — DP O(n)
- [ ] Coin Change — DP O(amount·coins)
- [ ] Maximum Product Subarray — track max and min O(n)
- [ ] Word Break — DP O(n²·m)
- [ ] Longest Increasing Subsequence — patience sort or DP O(n log n)
- [ ] Partition Equal Subset Sum — 0/1 knapsack DP O(n·sum) **hard**

## 2D Dynamic Programming

- [ ] Unique Paths — DP or math O(m·n)
- [ ] Longest Common Subsequence — 2D DP O(m·n)
- [ ] Best Time to Buy and Sell Stock with Cooldown — state machine DP O(n)
- [ ] Coin Change II — unbounded knapsack O(amount·coins)
- [ ] Target Sum — DP or DFS O(n·sum)
- [ ] Interleaving String — 2D DP O(m·n)
- [ ] Longest Increasing Path in a Matrix — DFS + memo O(m·n)
- [ ] Distinct Subsequences — 2D DP O(m·n) **hard**
- [ ] Edit Distance — 2D DP O(m·n) **hard**
- [ ] Burst Balloons — interval DP O(n³) **hard**
- [ ] Regular Expression Matching — 2D DP O(m·n) **hard**

## Intervals

- [ ] Insert Interval — one-pass O(n)
- [ ] Merge Intervals — sort + merge O(n log n)
- [ ] Non-Overlapping Intervals — greedy, min removals O(n log n)
- [ ] Meeting Rooms — sort + check O(n log n)
- [ ] Meeting Rooms II — min-heap O(n log n)
- [ ] Minimum Interval to Include Each Query — sort + heap **hard**

## Math & Geometry

- [ ] Rotate Image — in-place transpose + reverse O(n²)
- [ ] Spiral Matrix — simulation O(m·n)
- [ ] Set Matrix Zeroes — first row/col as flags O(m·n)
- [ ] Happy Number — fast/slow pointer on sequence O(log n)
- [ ] Plus One — O(n)
- [ ] Pow(x, n) — fast exponentiation O(log n)
- [ ] Multiply Strings — grade school multiplication O(m·n)
- [ ] Detect Squares — hash map of points O(1) add, O(n) count

## Bit Manipulation

- [ ] Single Number — XOR trick O(n)
- [ ] Number of 1 Bits — bit count O(1) since 32-bit
- [ ] Counting Bits — DP with bit pattern O(n)
- [ ] Reverse Bits — bit manipulation O(1) since 32-bit
- [ ] Missing Number — XOR or sum formula O(n)
- [ ] Sum of Two Integers — bit add without + O(1) since 32-bit
- [ ] Reverse Integer — digit extraction O(log n)

---

## Priority Order

Work through sections in this order:
1. Arrays & Hashing (foundation for everything)
2. Two Pointers + Sliding Window
3. Stack
4. Binary Search
5. Linked List
6. Trees (most common interview category)
7. Heap
8. Backtracking
9. Graphs
10. 1D DP → 2D DP
11. Intervals, Math, Bit Manipulation (skim if time-limited)
