---
id: dsa-problem-sets-arrays-hashing
title: Arrays & Hashing
slug: /dsa/problem-sets/arrays-hashing
track: dsa
prerequisites: []
minutes: 16
tags: []
---

# Arrays & Hashing

## Core Idea

Use a HashMap or HashSet to get O(1) lookup instead of O(n) scanning. Trade space for time.

**When to reach for a HashMap:**
- Need to track counts/frequencies
- Need to look up "have I seen X before?"
- Need to find a complement or pair

---

## Problems

Each problem has its own page: statement, approach, solution and complexity.

| Problem | Difficulty |
|---|---|
| [Two Sum](../10-problems/two-sum.md) | Easy |
| [Contains Duplicate](../10-problems/contains-duplicate.md) | Easy |
| [Valid Anagram](../10-problems/valid-anagram.md) | Easy |
| [Group Anagrams](../10-problems/group-anagrams.md) | Medium |
| [Top K Frequent Elements](../10-problems/top-k-frequent-elements.md) | Medium |
| [Product of Array Except Self](../10-problems/product-of-array-except-self.md) | Medium |
| [Encode and Decode Strings](../10-problems/encode-and-decode-strings.md) | Medium |
| [Longest Consecutive Sequence](../10-problems/longest-consecutive-sequence.md) | Medium |
| [Valid Sudoku](../10-problems/valid-sudoku.md) | Medium |

---

## Interviewer Follow-ups & Complexity Challenges

**Common follow-up questions:**

1. *"Two Sum — can you do it in O(1) space?"*
   → Only if array is **sorted** (use two pointers). HashMap is required for unsorted O(n) time. Trade: O(n log n) sort + O(1) space vs. O(n) time + O(n) space.

2. *"What if numbers can repeat in Two Sum and you need all pairs?"*
   → Store `index` in the map, skip pairs where `i == j`. Or collect all matching index pairs.

3. *"Top K Frequent — can you do it faster than O(n log n) sort?"*
   → Yes — bucket sort on frequency. Bucket index = frequency, max bucket = n. O(n).

4. *"Group Anagrams — what if strings are very long?"*
   → Sort key becomes O(L log L) per string. Alternative: use character-count tuple as key — O(L) per string but constant factor is 26.

5. *"Longest Consecutive — why must we only start at sequence heads?"*
   → Because starting mid-sequence causes O(n²) work. The check `!map.contains(n-1)` ensures we process each sequence exactly once: O(n) total.

**When asked to reduce space:**

| Problem | Current Space | Optimization |
|---|---|---|
| Two Sum | O(n) hash map | O(1) if sorted → two pointers |
| Contains Duplicate | O(n) set | O(n log n) sort in-place, then O(1) adjacent check |
| Product Except Self | O(n) output | Already O(1) extra (output array doesn't count) |

---

## Similar Problems to Practice

| Problem | Difficulty | Key Twist vs. What You Know |
|---|---|---|
| Two Sum II (sorted) | Easy | Two pointers instead of hash map |
| 4Sum | Medium | Extend 3Sum — fix two outer loops |
| Find All Duplicates in an Array | Medium | Mark visited using sign flip (O(1) space) |
| Minimum Window Substring | Hard | Sliding window with frequency map |
| Subarray Sum Equals K | Medium | Prefix sum + hash map |

---

## Pattern Recognition for This Category

```
"Needs O(1) lookup by value"      → HashMap
"Need to group by some property"  → HashMap<key, List>
"Detect duplicates"               → HashSet
"Count frequencies"               → int[26] (chars) or HashMap
"Find pair summing to target"     → Complement lookup in map
"Top K by frequency"              → Bucket sort (bounded) or min-heap size K
"Consecutive sequence"            → Set + only start at heads
```
