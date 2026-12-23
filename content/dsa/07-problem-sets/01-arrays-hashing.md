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

## Two Sum

> **U:** Array unsorted; ints can be negative; exactly one solution guaranteed; return 0-based indices; can't reuse same element.
> **M:** "Find pair summing to target" → HashMap complement lookup (O(n))
> **R:** Trace `[2,7,11,15], target=9`: i=0 add 2→0; i=1 complement=2 found → `[0,1]` ✓ · Edge: `[3,3], target=6` → stores 3→0, finds 3 at next step → `[0,1]` ✓

**Problem:** Find two indices where `nums[i] + nums[j] == target`. Exactly one solution exists; you may not use the same element twice.

**Approach:** Store each number's index as you scan. For each new number, check if its complement is already stored.

```java
public int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        int complement = target - nums[i];
        if (seen.containsKey(complement)) {
            return new int[]{seen.get(complement), i};
        }
        seen.put(nums[i], i);
    }
    return new int[]{};
}
```
```python
def two_sum(nums: list[int], target: int) -> list[int]:
    seen: dict[int, int] = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
```

**Why it works:** When we reach `nums[i]`, if `target - nums[i]` is in `seen`, we have our pair. Store index because the problem wants indices.

**Complexity:** O(n) time, O(n) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Two Sum II (sorted) | Easy | Input sorted → two pointers instead of hash map; O(1) space |
| 4Sum | Medium | Fix two outer loops O(n²), two pointers for inner pair |
| 3Sum | Medium | Fix one element, two pointers for remaining pair; dedup required |
| Subarray Sum Equals K | Medium | Prefix sum + hash map to count subarrays summing to k |
| Two Sum IV (BST) | Easy | BST traversal + hash set for complement lookup |

---

## Contains Duplicate

> **U:** Array of ints; can be empty (return false); can have negatives; return bool — true if any value appears at least twice.
> **M:** "Have I seen X before?" → HashSet add-and-check (O(n))
> **R:** Trace `[1,2,3,1]`: add 1; add 2; add 3; try add 1 → `add()` returns false → `true` ✓ · Edge: `[]` → no iterations → `false` ✓

**Problem:** Given an integer array, return true if any value appears at least twice, or false if all elements are distinct.

```java
public boolean containsDuplicate(int[] nums) {
    Set<Integer> seen = new HashSet<>();
    for (int n : nums) {
        if (!seen.add(n)) return true;  // add() returns false if already present
    }
    return false;
}
```

**Complexity:** O(n) time, O(n) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Contains Duplicate II | Easy | Duplicate must be within index distance k — sliding window set |
| Contains Duplicate III | Hard | Duplicate within value distance t — TreeSet range query O(log k) |
| Find the Duplicate Number | Medium | Only one duplicate in 1..n; must use O(1) space — Floyd's cycle |
| Find All Duplicates in an Array | Medium | Multiple duplicates; mark index negative as visited — O(1) space |
| Missing Number | Easy | XOR or Gauss sum to find the absent value |

---

## Valid Anagram

> **U:** Lowercase English letters only (a-z); two separate strings; check if one is a rearrangement of the other; return bool.
> **M:** "Same char frequencies" → int[26] frequency array — increment for s, decrement for t (O(n))
> **R:** Trace `s="anagram", t="nagaram"`: both length 7; all counts cancel to 0 → `true` ✓ · Edge: `s="a", t="ab"` → lengths differ → `false` ✓

**Problem:** Given two strings s and t, return true if t is an anagram of s — same characters in any order.

```java
public boolean isAnagram(String s, String t) {
    if (s.length() != t.length()) return false;
    int[] count = new int[26];
    for (char c : s.toCharArray()) count[c - 'a']++;
    for (char c : t.toCharArray()) {
        count[c - 'a']--;
        if (count[c - 'a'] < 0) return false;
    }
    return true;
}
```

**Complexity:** O(n) time, O(1) space (array size is fixed at 26).

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Group Anagrams | Medium | Group all strings by anagram class — sorted form as hash key |
| Find All Anagrams in a String | Medium | Sliding window of size `p.length()` over s; return all start indices |
| Ransom Note | Easy | Same frequency check — can magazine chars cover ransom note |
| Minimum Steps to Make Two Strings Anagram | Medium | Count frequency differences; each difference = one swap |
| Palindrome Permutation | Easy | At most one char with odd count → valid palindrome anagram exists |

---

## Group Anagrams

**Problem:** Given an array of strings, group all anagrams together and return the groups in any order. Two strings are anagrams if they contain the same characters the same number of times.

> **U:** All lowercase letters; output order doesn't matter; groups can be size 1; empty string `""` is a valid input (anagram of itself).
> **M:** "Group by sorted form" → HashMap<SortedString, List> (O(n · k log k))
> **R:** Trace `["eat","tea","tan","ate","nat","bat"]`: "eat"→"aet", "tea"→"aet" (same group); "tan"→"ant", "nat"→"ant"; "bat"→"abt" → 3 groups ✓ · Edge: `[""]` → one group with one empty string ✓

**Key insight:** Anagrams have the same sorted form — use that as the hash key.

```java
public List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> groups = new HashMap<>();
    for (String s : strs) {
        char[] chars = s.toCharArray();
        Arrays.sort(chars);
        String key = new String(chars);
        groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(groups.values());
}
```

**Complexity:** O(n · k log k) where k = max string length.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Valid Anagram | Easy | Same idea — just check two strings instead of grouping many |
| Find All Anagrams in a String | Medium | Sliding window of size `p.length()` + frequency map comparison |
| Sort Characters By Frequency | Medium | Group by character frequency, not sorted form |
| Minimum Steps to Make Two Strings Anagram | Medium | Count char frequency diff — how many swaps needed |
| Palindrome Permutation | Easy | Check if any anagram of string is a palindrome (at most one odd-count char) |

---

## Top K Frequent Elements

> **U:** Array of ints; k guaranteed valid (1 ≤ k ≤ unique elements); return any ordering of the k most frequent; ints can be negative.
> **M:** "Top K by frequency" → Bucket sort on frequency (O(n)) or min-heap size k (O(n log k))
> **R:** Trace `[1,1,1,2,2,3], k=2`: freq={1:3,2:2,3:1}; buckets[3]=[1], buckets[2]=[2]; iterate from back → `[1,2]` ✓ · Edge: `[1], k=1` → freq={1:1} → `[1]` ✓

**Problem:** Given an integer array and an integer k, return the k most frequent elements in any order.

**Approach A — heap:** Push all into a min-heap of size k. O(n log k).

**Approach B — bucket sort:** Since max frequency ≤ n, use array indexed by frequency. O(n).

```java
public int[] topKFrequent(int[] nums, int k) {
    Map<Integer, Integer> count = new HashMap<>();
    for (int n : nums) count.merge(n, 1, Integer::sum);

    // Bucket sort: index = frequency
    List<Integer>[] buckets = new List[nums.length + 1];
    for (int n : count.keySet()) {
        int freq = count.get(n);
        if (buckets[freq] == null) buckets[freq] = new ArrayList<>();
        buckets[freq].add(n);
    }

    int[] result = new int[k];
    int idx = 0;
    for (int i = buckets.length - 1; i >= 0 && idx < k; i--) {
        if (buckets[i] != null) {
            for (int n : buckets[i]) {
                if (idx < k) result[idx++] = n;
            }
        }
    }
    return result;
}
```

**Complexity:** O(n) bucket sort approach; O(n log k) heap approach.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Kth Largest Element in an Array | Medium | Single element by rank — quickselect O(n) avg or heap O(n log k) |
| Top K Frequent Words | Medium | Same approach; ties broken lexicographically |
| Sort Characters By Frequency | Medium | Full sort by frequency descending, not just top k |
| K Closest Points to Origin | Medium | Min-heap or quickselect on Euclidean distance |
| Find K Pairs with Smallest Sums | Medium | Min-heap over (u+v) pairs from two sorted arrays |

---

## Product of Array Except Self

> **U:** Array of ints (can be negative, can include zero); output[i] = product of all except nums[i]; no division allowed; O(n) time, O(1) extra space (output array doesn't count).
> **M:** "Prefix + suffix product passes" → Two-pass: left-to-right then right-to-left (O(n), O(1) extra)
> **R:** Trace `[1,2,3,4]`: prefix pass → `[1,1,2,6]`; suffix pass (suffix=1): i=3→6·1=6, i=2→2·4=8, i=1→1·12=12, i=0→1·24=24 → `[24,12,8,6]` ✓ · Edge: `[0,1,2]` → `[2,0,0]` ✓

**Problem:** Given an integer array, return an array where `output[i]` equals the product of all elements except `nums[i]`. Solve without using division in O(n) time.

**Approach:** Two-pass. Left pass: `result[i]` = product of everything to the left. Right pass: multiply by product of everything to the right.

```java
public int[] productExceptSelf(int[] nums) {
    int n = nums.length;
    int[] result = new int[n];
    Arrays.fill(result, 1);

    int prefix = 1;
    for (int i = 0; i < n; i++) {
        result[i] = prefix;
        prefix *= nums[i];
    }

    int suffix = 1;
    for (int i = n - 1; i >= 0; i--) {
        result[i] *= suffix;
        suffix *= nums[i];
    }
    return result;
}
```

**Example:** `[1,2,3,4]` → prefix pass gives `[1,1,2,6]`, suffix pass gives `[24,12,4,1]`.

**Complexity:** O(n) time, O(1) extra space (output array doesn't count).

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Trapping Rain Water | Hard | Same prefix/suffix pass idea applied to max heights |
| Maximum Product Subarray | Medium | DP tracking both max and min (negatives can flip sign) |
| Range Product Queries of Powers | Medium | Prefix products for range queries |
| Running Sum of 1d Array | Easy | Simpler prefix sum (no "except self" twist) |
| Construct Product Matrix | Medium | 2D generalization — prefix/suffix product across a matrix |

---

## Encode and Decode Strings

> **U:** List of strings (can contain any character including `#` and spaces); must encode to a single string and decode back exactly; design the protocol yourself.
> **M:** "Length-prefix encoding" → `len#str` per element; decoder reads length, skips `#`, extracts exactly that many chars (O(n) each)
> **R:** Trace `["hello","#world"]`: encode → `"5#hello6##world"`; decode: i=0 → j=1, len=5, extract "hello"; i=7 → j=8, len=6, extract "#world" ✓ · Edge: `[""]` → encodes as "0#", decodes back to `[""]` ✓

**Problem:** Design an algorithm to encode a list of strings to a single string, and decode that string back to the original list. The encoded string must be transmittable over a network.

**Approach:** Length-prefix encoding. `4#word` means "next 4 chars are a word".

```java
public String encode(List<String> strs) {
    StringBuilder sb = new StringBuilder();
    for (String s : strs) {
        sb.append(s.length()).append('#').append(s);
    }
    return sb.toString();
}

public List<String> decode(String s) {
    List<String> result = new ArrayList<>();
    int i = 0;
    while (i < s.length()) {
        int j = s.indexOf('#', i);
        int len = Integer.parseInt(s.substring(i, j));
        result.add(s.substring(j + 1, j + 1 + len));
        i = j + 1 + len;
    }
    return result;
}
```

**Complexity:** O(n) encode and decode, where n = total chars across all strings.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Serialize and Deserialize Binary Tree | Hard | Same encoding challenge but for tree structure with null markers |
| Serialize and Deserialize BST | Medium | Compact encoding exploiting BST properties (no nulls needed) |
| Design a File System | Medium | Similar protocol design — paths as keys, values as integers |
| String Compression | Easy | Run-length encoding; consecutive repeated chars → count + char |
| Implement strStr() | Easy | String scanning foundation used in length-prefix decoding |

---

## Longest Consecutive Sequence

> **U:** Unsorted array of ints; find the length of the longest sequence of consecutive integers; O(n) time required; can have duplicates (ignore them).
> **M:** "Consecutive sequence detection" → HashSet + only start counting at sequence heads where `n-1` not in set (O(n))
> **R:** Trace `[100,4,200,1,3,2]`: set={100,4,200,1,3,2}; check 1: 0 not in set → count 1,2,3,4 → length 4; check 100: 99 not in set → length 1 → `4` ✓ · Edge: `[]` → best=0 → `0` ✓

**Problem:** Given an unsorted integer array, return the length of the longest sequence of consecutive integers (e.g. `[1,2,3,4]`). Must run in O(n) time.

**Key insight:** Only start counting from the beginning of a sequence (where `n-1` is NOT in the set). Prevents O(n²) re-counting.

```java
public int longestConsecutive(int[] nums) {
    Set<Integer> numSet = new HashSet<>();
    for (int n : nums) numSet.add(n);

    int best = 0;
    for (int n : numSet) {
        if (!numSet.contains(n - 1)) {   // start of a sequence
            int length = 1;
            while (numSet.contains(n + length)) length++;
            best = Math.max(best, length);
        }
    }
    return best;
}
```

**Why O(n):** Every number is visited at most twice — once in outer loop, once in inner while.

**Complexity:** O(n) time, O(n) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Increasing Subsequence | Medium | Elements don't need consecutive values — DP or patience sort |
| Longest Arithmetic Subsequence | Medium | Allow any common difference, not just ±1 |
| Max Consecutive Ones | Easy | Binary array; count run of 1s — no hash set needed |
| Max Consecutive Ones III | Medium | Allow k zero flips — sliding window |
| Number of Consecutive 1s in Binary | Easy | Bit manipulation; check run of set bits |

---

## Valid Sudoku

> **U:** Fixed 9×9 board with digits '1'–'9' or '.'; validate current state only (not solvable, just no repeats); each row, col, and 3×3 box must have no duplicates.
> **M:** "Track seen values per row/col/box" → HashSet with compound string keys (O(1) since fixed 9×9)
> **R:** Row with no duplicates passes; box index formula: `(r/3)*3+(c/3)` maps nine 3×3 boxes to 0–8 ✓ · Edge: same digit in two cells of same box → second `seen.add()` returns false → `false` ✓

**Problem:** Determine if a 9×9 Sudoku board is valid. Each row, column, and 3×3 sub-box must contain the digits 1–9 without repetition (empty cells marked `.` are ignored).

```java
public boolean isValidSudoku(char[][] board) {
    Set<String> seen = new HashSet<>();
    for (int r = 0; r < 9; r++) {
        for (int c = 0; c < 9; c++) {
            char val = board[r][c];
            if (val == '.') continue;
            int box = (r / 3) * 3 + (c / 3);
            if (!seen.add(val + " row" + r) ||
                !seen.add(val + " col" + c) ||
                !seen.add(val + " box" + box)) {
                return false;
            }
        }
    }
    return true;
}
```

**Box index formula:** `(row / 3) * 3 + (col / 3)` maps each 3×3 box to 0-8.

**Complexity:** O(1) time and space — board size is fixed at 9×9.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sudoku Solver | Hard | Same validity rules; backtrack to fill empty cells |
| N-Queens | Hard | Same constraint-satisfaction concept on a chessboard |
| Magic Squares In Grid | Medium | Validate 3×3 sub-grids for a different numerical property |
| Find Valid Matrix Given Row and Column Sums | Medium | Construct a matrix satisfying row/column constraints |
| Check if Every Row and Column Contains All Numbers | Easy | Simpler n×n version without sub-box constraint |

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
