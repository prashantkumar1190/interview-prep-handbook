---
id: dsa-problem-sets-bit-manipulation
title: Bit Manipulation
slug: /dsa/problem-sets/bit-manipulation
track: dsa
prerequisites: []
minutes: 12
tags: []
---

# Bit Manipulation

## Core Concepts

**Key operations:**
| Operation | Java | Use Case |
|---|---|---|
| AND | `a & b` | Mask off bits, check if bit set |
| OR | `a \| b` | Set bits |
| XOR | `a ^ b` | Toggle bits, cancel paired values |
| NOT | `~a` | Flip all bits |
| Left shift | `a << k` | Multiply by 2^k |
| Right shift | `a >> k` | Divide by 2^k (signed) |
| Unsigned right | `a >>> k` | Divide by 2^k (unsigned) |
| Check kth bit | `(a >> k) & 1` | — |
| Set kth bit | `a \| (1 << k)` | — |
| Clear kth bit | `a & ~(1 << k)` | — |
| Lowest set bit | `a & (-a)` | Isolate rightmost 1 |
| Remove lowest | `a & (a - 1)` | Count set bits (Kernighan) |

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Single Number](../10-problems/single-number.md) | Easy |
| [Number of 1 Bits](../10-problems/number-of-1-bits.md) | Easy |
| [Counting Bits](../10-problems/counting-bits.md) | Easy |
| [Reverse Bits](../10-problems/reverse-bits.md) | Easy |
| [Missing Number](../10-problems/missing-number.md) | Easy |
| [Sum of Two Integers](../10-problems/sum-of-two-integers.md) | Medium |
| [Reverse Integer](../10-problems/reverse-integer.md) | Medium |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Number of 1 Bits — do you know a faster method than checking each bit?"*
   → Brian Kernighan's algorithm: `n &= (n - 1)` removes the lowest set bit each time. Loop runs exactly as many times as there are 1s. For sparse bit patterns (few 1s), this is faster.

2. *"Counting Bits — why is `dp[i] = dp[i >> 1] + (i & 1)` correct?"*
   → Right-shifting `i` by 1 drops the last bit. The number of 1s in `i >> 1` is already computed. We just add whether the dropped last bit was a 1 (`i & 1`). This builds up the table in O(n) using already-computed results.

3. *"Sum of Two Integers without +/- — when does the loop terminate?"*
   → When carry becomes 0. The XOR gives the sum without carry; AND+shift gives the carry. After at most 32 iterations the carry must be 0 (carry can only involve higher bits). Practical worst case: `1 + (-1)` converges in 32 iterations.

4. *"Reverse Bits — could you precompute for speed?"*
   → For repeated calls: precompute reversed values for all 8-bit chunks (256 entries). For any 32-bit int, split into four bytes, reverse each using the lookup, then combine in reversed byte order. O(1) per call after O(256) precompute.

5. *"Missing Number — there are three approaches (XOR, sum formula, sort). What are their space complexities?"*
   → XOR: O(1) extra. Sum formula: O(1) extra. Sort: O(1) if in-place, but mutates input. HashSet: O(n). XOR is the most elegant: XOR all indices and all values; duplicates cancel.

**Bit trick reference:**

| Operation | Code |
|---|---|
| Check if bit i is set | `(n >> i) & 1` |
| Set bit i | `n |= (1 << i)` |
| Clear bit i | `n &= ~(1 << i)` |
| Toggle bit i | `n ^= (1 << i)` |
| Remove lowest set bit | `n &= (n - 1)` |
| Isolate lowest set bit | `n & (-n)` |
| Check power of 2 | `n > 0 && (n & (n-1)) == 0` |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Single Number II (appears 3x) | Medium | Bit counter mod 3 — count each bit position |
| Bitwise AND of Numbers Range | Medium | Common prefix of bits in [m, n] |
| Maximum XOR of Two Numbers | Medium | Trie of binary representations |
| Subsets (bit-based) | Medium | Each i from 0 to 2^n represents a subset |
| Power of Two / Three / Four | Easy | `n > 0 && (n & (n-1)) == 0` patterns |

---

## Pattern Recognition

```
"Count set bits"                    → Kernighan n &= (n-1) or dp[i>>1]+(i&1)
"Add without + or -"                → XOR (sum) + AND<<1 (carry), loop until carry=0
"Find unique element (rest appear twice)" → XOR all — pairs cancel
"Reverse bit order"                 → Shift + OR, 32 times
"Number with specific bit property" → Isolate/check bits with masks
"All subsets of a set"              → Enumerate 0 to 2^n - 1 (each bit = element in/out)
```
