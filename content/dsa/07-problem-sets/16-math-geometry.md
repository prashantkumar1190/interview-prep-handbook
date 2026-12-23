---
id: dsa-problem-sets-math-geometry
title: Math & Geometry
slug: /dsa/problem-sets/math-geometry
track: dsa
prerequisites: []
minutes: 14
tags: []
---

# Math & Geometry

## Core Concepts

**Common patterns:**
- Matrix in-place manipulation: rotate, spiral, zero-out
- Fast exponentiation: O(log n) instead of O(n)
- Detecting cycles: Floyd's or set membership
- Large number arithmetic without overflow tricks

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Rotate Image](../10-problems/rotate-image.md) | Medium |
| [Spiral Matrix](../10-problems/spiral-matrix.md) | Medium |
| [Set Matrix Zeroes](../10-problems/set-matrix-zeroes.md) | Medium |
| [Happy Number](../10-problems/happy-number.md) | Easy |
| [Plus One](../10-problems/plus-one.md) | Easy |
| [Pow(x, n)](../10-problems/pow-x-n.md) | Medium |
| [Multiply Strings](../10-problems/multiply-strings.md) | Medium |
| [Detect Squares](../10-problems/detect-squares.md) | Medium |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Rotate Image — can you do it without the two-step (transpose + reverse)?"*
   → Four-way swap in a single pass: rotate each element and its three 90°-rotation partners simultaneously. `(r, c) → (c, n-1-r) → (n-1-r, n-1-c) → (n-1-c, r)`. Still O(n²) time, O(1) space — just one pass vs two.

2. *"Spiral Matrix — how would you handle sparse entries or non-square matrices?"*
   → The shrinking-boundary approach handles non-square naturally. After visiting each edge, check `top <= bottom` and `left <= right` before the next direction to handle odd-shaped boundaries.

3. *"Pow(x, n) — what's the edge case with n = Integer.MIN_VALUE?"*
   → `-Integer.MIN_VALUE` overflows `int` range. Convert to `long N = n` immediately. Then `Math.abs(N)` is safe. Always mention this.

4. *"Set Matrix Zeroes — what if you can only use O(1) extra space?"*
   → Use the first row and first column of the matrix itself as the marker arrays. Track separately whether the first row/column themselves need zeroing (requires two boolean variables).

5. *"Happy Number — how do you know it won't loop infinitely?"*
   → For any number, repeated digit-squaring eventually enters a cycle. Use Floyd's cycle detection (slow/fast pointers on the sequence of values) OR a HashSet to detect revisiting.

**Problem space complexity:**

| Problem | Brute Force Space | Optimized Space |
|---|---|---|
| Rotate Image | O(n²) copy | O(1) in-place transpose+reverse |
| Set Matrix Zeroes | O(m+n) marker arrays | O(1) using row/col as markers |
| Spiral Matrix | O(m×n) result | O(1) extra (result array doesn't count) |
| Happy Number | O(1) if cycle known | O(1) Floyd's cycle vs O(n) HashSet |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Transpose Matrix | Easy | Swap across diagonal (simpler than rotate) |
| Count Primes | Medium | Sieve of Eratosthenes O(n log log n) |
| Excel Sheet Column Number | Easy | Base-26 to decimal conversion |
| Rectangle Area | Medium | Inclusion-exclusion for overlapping rectangles |
| Max Points on a Line | Hard | GCD-normalized slope as HashMap key |

---

## Pattern Recognition

```
"Rotate 2D array in-place"              → Transpose (swap across diagonal) + reverse rows
"Traverse matrix in spiral"             → Shrinking-boundary (top/bottom/left/right)
"Fast power / large exponent"           → Repeated squaring, convert n to long
"Integer overflow in multiply"          → Use long; check sign/value carefully
"Cycle detection in a sequence"         → Floyd's slow/fast pointers
"Geometric property (points, squares)"  → HashMap-based O(1) lookup by coordinate
```
