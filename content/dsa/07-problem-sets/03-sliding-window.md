---
id: dsa-problem-sets-sliding-window
title: Sliding Window
slug: /dsa/problem-sets/sliding-window
track: dsa
prerequisites: []
minutes: 12
tags: []
---

# Sliding Window

## Core Idea

Maintain a window `[l, r]` over a sequence. Expand right to grow, contract left to shrink.

**Two types:**
- **Fixed size:** window size is given
- **Variable size:** window shrinks when a constraint is violated

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Best Time to Buy and Sell Stock](../10-problems/best-time-to-buy-and-sell-stock.md) | Easy |
| [Longest Substring Without Repeating Characters](../10-problems/longest-substring-without-repeating-characters.md) | Medium |
| [Longest Repeating Character Replacement](../10-problems/longest-repeating-character-replacement.md) | Medium |
| [Permutation in String](../10-problems/permutation-in-string.md) | Medium |
| [Minimum Window Substring](../10-problems/minimum-window-substring.md) | Hard |
| [Sliding Window Maximum](../10-problems/sliding-window-maximum.md) | Hard |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Minimum Window Substring — can you do it without storing the full substring?"*
   → Store only `start` and `minLen`, reconstruct at the end: `s.substring(start, start + minLen)`. Avoids string concatenation inside the loop.

2. *"Longest Repeating Character Replacement — why is `maxCount` never decremented when we shrink?"*
   → Because we're only interested in a window **larger** than what we've seen. Even if `maxCount` becomes stale, it correctly represents a valid window size from before. We'll only update it when we find a genuinely better window.

3. *"Sliding Window Maximum — why is the deque sufficient without tracking all elements?"*
   → Any element smaller than a newer element will never be the maximum for future windows. The deque maintains only "candidates" — elements that are still larger than everything after them.

4. *"What's the difference between fixed and variable sliding window?"*
   → Fixed: window size given, slide one step at a time. Variable: expand right always, contract left when constraint violated. Min Window is variable; Sliding Window Maximum is fixed.

5. *"Can Minimum Window be solved with just two pointers without maps?"*
   → Only if `t` has a small alphabet (e.g., lowercase only). Use `int[128]` arrays instead of maps — faster in practice but conceptually the same O(n).

**When asked to reduce space:**

| Problem | Space | Reduction |
|---|---|---|
| Minimum Window | O(|t|) for maps | Use int[128] for ASCII characters |
| Sliding Window Max | O(k) deque | Cannot avoid — deque is required |
| Permutation in String | O(26) arrays | Already minimal |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist |
|---|---|---|
| Max Consecutive Ones III | Medium | Flip at most k zeros → sliding window |
| Minimum Size Subarray Sum | Medium | Variable window, find shortest with sum ≥ target |
| Fruit Into Baskets | Medium | At most 2 distinct types (k=2 distinct) |
| Longest Subarray of 1's After Deleting One Element | Medium | Allow one 0 in window |
| Subarrays with K Different Integers | Hard | Exactly k = at-most-k minus at-most-(k-1) |

---

## Pattern Recognition

```
"Longest/shortest subarray with property"  → Variable sliding window
"Fixed size window, aggregate"             → Slide and update incrementally
"Need max over every window of size k"     → Monotonic deque
"Window valid when count ≤ k"              → Shrink when violated, grow otherwise
"Permutation/anagram detection"            → Fixed window + frequency array compare
```
