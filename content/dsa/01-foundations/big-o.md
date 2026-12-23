---
id: dsa-foundations-big-o
title: Big O Notation
slug: /dsa/foundations/big-o
track: dsa
prerequisites: []
minutes: 5
tags: []
---

# Big O Notation

## What It Is

Big O describes how **runtime or memory grows as input size grows**. It's a worst-case upper bound — not the exact time, just the shape of growth.

```
O(1)       constant    — doesn't grow
O(log n)   logarithmic — doubles input, adds 1 step
O(n)       linear      — doubles input, doubles steps
O(n log n) linearithmic — sorting algorithms
O(n²)      quadratic   — nested loops
O(2ⁿ)      exponential — recursive brute force
O(n!)      factorial   — permutations
```

**Visual intuition:** n = 1,000,000

| Complexity | Operations |
|------------|-----------|
| O(1) | 1 |
| O(log n) | ~20 |
| O(n) | 1,000,000 |
| O(n log n) | ~20,000,000 |
| O(n²) | 1,000,000,000,000 (too slow) |
| O(2ⁿ) | way too slow |

---

## Rules for Calculating Big O

**Rule 1 — Drop constants**
```
O(2n)  → O(n)
O(n/2) → O(n)
```

**Rule 2 — Drop lower-order terms**
```
O(n² + n)  → O(n²)
O(n + 100) → O(n)
```

**Rule 3 — Different inputs = different variables**
```java
// This is O(a + b), NOT O(n)
void foo(int[] a, int[] b) {
    for (int x : a) { }   // O(a)
    for (int y : b) { }   // O(b)
}
```

**Rule 4 — Nested loops multiply**
```java
// O(n²) — for every i, you loop through j
for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) { }
}

// O(n·m) — different sizes
for (int i = 0; i < n; i++) {
    for (int j = 0; j < m; j++) { }
}
```

---

## Amortized Analysis

Some operations are occasionally expensive but cheap on average.

**Example: dynamic array append**
- Usually O(1) — just write to next slot
- Occasionally O(n) — when array is full, copy everything
- Amortized: **O(1)** because expensive copies happen rarely

The rule: total cost of N operations / N = amortized cost per operation.

---

## Space Complexity

Space complexity follows the same rules but counts **memory allocated**, not operations.

```java
int sumList(int[] nums) {         // O(1) space — only one variable
    int total = 0;
    for (int n : nums) total += n;
    return total;
}

int[] copyList(int[] nums) {      // O(n) space — new array same size
    int[] result = new int[nums.length];
    for (int i = 0; i < nums.length; i++) result[i] = nums[i] * 2;
    return result;
}

int[][] makePairs(int[] nums) {   // O(n²) space — n×n matrix
    int n = nums.length;
    int[][] pairs = new int[n][n];
    for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++)
            pairs[i][j] = nums[i] + nums[j];
    return pairs;
}
```

**Call stack counts too:**
```java
int factorial(int n) {   // O(n) space — n frames on call stack
    if (n == 0) return 1;
    return n * factorial(n - 1);
}
```

---

## Best, Average, Worst Case

| Algorithm | Best | Average | Worst |
|-----------|------|---------|-------|
| Binary search | O(1) | O(log n) | O(log n) |
| QuickSort | O(n log n) | O(n log n) | O(n²) |
| Bubble sort | O(n) | O(n²) | O(n²) |
| Hash map lookup | O(1) | O(1) | O(n) |

**What matters in interviews:** usually worst-case unless the interviewer specifies.

Hash map worst case is O(n) due to collisions, but expected O(1). Say "expected O(1)" to be precise.

---

## Common Complexities and Their Sources

| Complexity | Typical source |
|------------|---------------|
| O(1) | Array index access, hash map lookup, math formula |
| O(log n) | Binary search, balanced BST operations |
| O(n) | Single loop, linear scan |
| O(n log n) | Efficient sorting (merge sort, heap sort) |
| O(n²) | Nested loops over same data |
| O(n³) | Triple nested loops (Floyd-Warshall) |
| O(2ⁿ) | Generating all subsets, brute-force recursion |
| O(n!) | Generating all permutations |

---

## Pitfalls

**Pitfall 1: Assuming a loop = O(n)**
```java
// This is O(log n), not O(n)
while (n > 1) {
    n /= 2;
}
```

**Pitfall 2: Forgetting recursive call stack space**
```java
// Time O(n), but also Space O(n) for the call stack
void dfs(TreeNode node) {
    if (node == null) return;
    dfs(node.left);
    dfs(node.right);
}
```

**Pitfall 3: Thinking copy is free**
```java
new ArrayList<>(nums);           // O(n) copy, not O(1)
sb.toString();                   // O(n) string build from StringBuilder
Arrays.copyOf(arr, arr.length);  // O(n) array copy
```

**Pitfall 4: Java sort is O(n log n)**
```java
Arrays.sort(arr);            // O(n log n) — always (primitives: dual-pivot quicksort)
Collections.sort(list);      // O(n log n) — always (objects: TimSort)
```

---

## Practice

Before solving any problem, state:
1. What is n? (the input size)
2. What algorithm am I using?
3. Time complexity? Space complexity?
4. Can I do better?
