---
id: dsa-foundations-overview
title: Module 01 — Foundations
slug: /dsa/foundations/overview
track: dsa
prerequisites: []
minutes: 2
tags: []
---

# Module 01 — Foundations

## Concepts

### Big O Analysis
- Time complexity: how runtime grows with input size
- Space complexity: how memory grows
- Best / average / worst case — which one matters and when
- Amortized analysis (e.g. dynamic array append is O(1) amortized)
- Common complexities ranked: O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)

### Arrays
- Contiguous memory — why random access is O(1)
- Insertion/deletion cost at different positions
- Two-pass vs one-pass thinking

### Strings
- Immutability in most languages — why string building in a loop is O(n²)
- Character frequency maps (the backbone of many string problems)
- Palindrome checks, anagram detection patterns

### Hash Maps / Hash Sets
- Average O(1) insert/lookup — understand when it degrades
- Collision handling: chaining vs open addressing
- When to reach for a map first (most frequency/count problems)

## Key Insight

Most easy–medium problems reduce to: **iterate + hash map to remember what you've seen**. Master this before anything else.

## Practice Problems

- Two Sum
- Valid Anagram
- Contains Duplicate
- Group Anagrams
- Top K Frequent Elements
- Product of Array Except Self
- Longest Common Prefix
