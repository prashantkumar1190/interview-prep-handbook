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

## Best Time to Buy and Sell Stock

> **U:** Can only buy once then sell once; must buy before sell; no short-selling; return max profit (0 if no profit possible).
> **M:** "One-pass minimum tracking" → Track running min as buy point; compute profit at each step (O(n) O(1))
> **R:** Trace `[7,1,5,3,6,4]`: minPrice=7; p=1 minPrice=1; p=5 profit=4; p=6 profit=5; p=4 → `5` ✓ · Edge: `[7,6,4,3,1]` → profit never improves → `0` ✓

**Problem:** Given an array of stock prices where `prices[i]` is the price on day `i`, return the maximum profit from buying and selling exactly once. Return 0 if no profit is possible.

**Approach:** Track minimum price seen so far as the "buy" point; compute profit at each step.

```java
public int maxProfit(int[] prices) {
    int minPrice = Integer.MAX_VALUE, maxProfit = 0;
    for (int p : prices) {
        minPrice = Math.min(minPrice, p);
        maxProfit = Math.max(maxProfit, p - minPrice);
    }
    return maxProfit;
}
```

**Complexity:** O(n) time, O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Best Time to Buy and Sell Stock II | Easy | Unlimited transactions — sum all positive consecutive differences |
| Best Time to Buy and Sell Stock with Cooldown | Medium | DP with cooldown state; can't buy day after selling |
| Best Time to Buy and Sell Stock with Transaction Fee | Medium | DP accounting for per-transaction fee |
| Maximum Subarray | Medium | Kadane's; same intuition as tracking minimum buy price |
| Maximum Profit in Job Scheduling | Hard | Interval scheduling + DP for non-overlapping jobs |

---

## Longest Substring Without Repeating Characters

> **U:** String of ASCII chars (may include spaces, symbols); return length of longest substring with all unique chars; empty string returns 0.
> **M:** "Contiguous unique chars" → Variable sliding window + HashSet: expand right, shrink left on duplicate (O(n))
> **R:** Trace `"abcabcbb"`: add a,b,c → len=3; r=3 'a' in set → shrink left past 'a' → window="bca"; continue → `3` ✓ · Edge: `"bbbbb"` → window never grows past 1 → `1` ✓

**Problem:** Given a string, find the length of the longest substring that contains no repeating characters.

**Approach:** Variable window. Expand right; when a duplicate enters, contract left until it's removed.

```java
public int lengthOfLongestSubstring(String s) {
    Set<Character> charSet = new HashSet<>();
    int l = 0, maxLen = 0;
    for (int r = 0; r < s.length(); r++) {
        while (charSet.contains(s.charAt(r))) {
            charSet.remove(s.charAt(l++));
        }
        charSet.add(s.charAt(r));
        maxLen = Math.max(maxLen, r - l + 1);
    }
    return maxLen;
}
```

**Complexity:** O(n) time, O(min(n, 128)) space for the character set.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Substring with At Most K Distinct Characters | Medium | Allow k distinct types; map tracks counts |
| Fruit Into Baskets | Medium | At most 2 distinct fruit types — k=2 version |
| Minimum Window Substring | Hard | Variable window but must contain all chars of t |
| Longest Repeating Character Replacement | Medium | Allow k replacements to maximize window length |
| Maximum Erasure Value | Medium | Same structure; maximize sum not length |

---

## Longest Repeating Character Replacement

> **U:** Uppercase English letters only; replace at most k characters; return length of longest valid substring after replacements; k ≥ 0.
> **M:** "Window valid if (size − maxFreq) ≤ k" → Sliding window + count array; shrink when too many replacements needed (O(n))
> **R:** Trace `"AABABBA", k=1`: window "AA" size=2 maxCount=2 valid; expand to "AAB" (3-2=1≤1) valid; expand to "AABA" (4-3=1) valid; expand to "AABAB" (5-3=2>1) → shrink l; ... → `4` ✓ · Edge: `k=0` → longest run of a single char ✓

**Problem:** Given a string of uppercase letters and an integer k, return the length of the longest substring containing the same letter after performing at most k character replacements.

**Key insight:** A window is valid if `(window_size - count_of_most_frequent_char) <= k`.

```java
public int characterReplacement(String s, int k) {
    int[] count = new int[26];
    int l = 0, maxCount = 0, maxLen = 0;
    for (int r = 0; r < s.length(); r++) {
        count[s.charAt(r) - 'A']++;
        maxCount = Math.max(maxCount, count[s.charAt(r) - 'A']);
        // Window invalid: need more replacements than k
        if ((r - l + 1) - maxCount > k) {
            count[s.charAt(l) - 'A']--;
            l++;
        }
        maxLen = Math.max(maxLen, r - l + 1);
    }
    return maxLen;
}
```

**Complexity:** O(n) time, O(26) = O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Longest Substring Without Repeating Characters | Medium | No replacements; each char must be unique |
| Max Consecutive Ones III | Medium | Binary array; flip at most k zeros — simpler version |
| Longest Subarray of 1's After Deleting One Element | Medium | k=1 version for binary arrays |
| Minimum Number of Operations to Make Array Continuous | Hard | Different constraint on sorted nums |
| Max Consecutive Ones | Easy | No flips; baseline consecutive count |

---

## Permutation in String

> **U:** s1 and s2 are lowercase; check if any permutation of s1 is a contiguous substring of s2; s1 may be longer than s2 (return false); return bool.
> **M:** "Fixed-size window matching frequency" → Slide window of size |s1|, compare char freq arrays (O(n))
> **R:** Trace `s1="ab", s2="eidbaooo"`: need={a:1,b:1}; window "ei"→no; "id"→no; "db"→no; "ba"={b:1,a:1} → matches → `true` ✓ · Edge: `s1="a", s2="b"` → no position matches → `false` ✓

**Problem:** Given two strings s1 and s2, return true if any permutation of s1 appears as a contiguous substring of s2.

**Approach:** Fixed-size window (size = s1.length()). Compare character frequency arrays.

```java
public boolean checkInclusion(String s1, String s2) {
    if (s1.length() > s2.length()) return false;
    int[] need = new int[26], window = new int[26];
    for (char c : s1.toCharArray()) need[c - 'a']++;
    for (int i = 0; i < s1.length(); i++) window[s2.charAt(i) - 'a']++;
    if (Arrays.equals(need, window)) return true;
    for (int i = s1.length(); i < s2.length(); i++) {
        window[s2.charAt(i) - 'a']++;
        window[s2.charAt(i - s1.length()) - 'a']--;
        if (Arrays.equals(need, window)) return true;
    }
    return false;
}
```

**Complexity:** O(n) time, O(26) = O(1) space.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Find All Anagrams in a String | Medium | Same approach; return all start indices instead of bool |
| Minimum Window Substring | Hard | Variable window; find the smallest window containing all of t |
| Group Anagrams | Medium | Group by sorted form — different structure, same anagram idea |
| Scramble String | Hard | Recursive permutation check with memoization |
| Valid Anagram | Easy | Fixed sizes, no sliding — just frequency compare |

---

## Minimum Window Substring (Hard)

> **U:** s and t non-empty ASCII strings; find smallest substring of s containing all chars of t (with counts); t may have duplicate chars; return "" if no valid window exists.
> **M:** "Variable window shrink when all required chars satisfied" → Sliding window + two frequency maps + `formed` counter (O(n))
> **R:** Trace `s="ADOBECODEBANC", t="ABC"`: expand until formed=3 at "ADOBEC"; shrink → remove A, formed=2; expand right for next A; eventually contract to "BANC" → `"BANC"` ✓ · Edge: `s="a", t="aa"` → can't satisfy count 2 → `""` ✓

**Problem:** Given strings s and t, return the minimum window substring of s that contains every character in t (including duplicates). Return `""` if no such window exists.

**Approach:** Variable window with two counters. `formed` tracks how many unique chars in `t` are satisfied.

```java
public String minWindow(String s, String t) {
    if (t.isEmpty()) return "";
    Map<Character, Integer> need = new HashMap<>(), have = new HashMap<>();
    for (char c : t.toCharArray()) need.merge(c, 1, Integer::sum);
    int formed = 0, required = need.size();
    int l = 0;
    String result = "";
    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        have.merge(c, 1, Integer::sum);
        if (need.containsKey(c) && have.get(c).equals(need.get(c))) formed++;
        while (formed == required) {
            if (result.isEmpty() || r - l + 1 < result.length())
                result = s.substring(l, r + 1);
            char left = s.charAt(l);
            have.merge(left, -1, Integer::sum);
            if (need.containsKey(left) && have.get(left) < need.get(left)) formed--;
            l++;
        }
    }
    return result;
}
```

**Complexity:** O(n) time, O(|t|) space for the maps.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Permutation in String | Medium | Fixed window; boolean result instead of shortest window |
| Find All Anagrams in a String | Medium | Fixed window; collect all matching start positions |
| Minimum Window Subsequence | Hard | Subsequence instead of substring — chars must appear in order |
| Smallest Range Covering Elements from K Lists | Hard | Multi-list generalization of minimum window |
| Subarrays with K Different Integers | Hard | Exactly-k = at-most-k minus at-most-(k-1) |

---

## Sliding Window Maximum (Hard)

> **U:** Array of ints (can be negative); k guaranteed ≤ n; return int array of max of each window; output size is n-k+1.
> **M:** "Maintain decreasing candidates" → Monotonic deque storing indices in decreasing value order; front = current max (O(n))
> **R:** Trace `[1,3,-1,-3,5,3,6,7], k=3`: add 1(dq=[0]); add 3→pop 1 dq=[1]; add -1 dq=[1,2]; i≥k: result[0]=nums[1]=3; add -3 dq=[1,2,3]; result[1]=3; add 5→pop all dq=[4]; result[2]=5; ... → `[3,3,5,5,6,7]` ✓ · Edge: `[1], k=1` → `[1]` ✓

**Problem:** Given an array and window size k, return an array of the maximum value in each sliding window of size k.

**Approach:** Monotonic deque — maintain indices in decreasing value order. Front always holds the max.

```java
public int[] maxSlidingWindow(int[] nums, int k) {
    int n = nums.length;
    int[] result = new int[n - k + 1];
    Deque<Integer> dq = new ArrayDeque<>();  // indices, decreasing values
    for (int i = 0; i < n; i++) {
        // Remove elements outside window
        while (!dq.isEmpty() && dq.peekFirst() < i - k + 1) dq.pollFirst();
        // Maintain decreasing order
        while (!dq.isEmpty() && nums[dq.peekLast()] < nums[i]) dq.pollLast();
        dq.offerLast(i);
        if (i >= k - 1) result[i - k + 1] = nums[dq.peekFirst()];
    }
    return result;
}
```

**Why deque:** O(n) total — each element added and removed at most once. Front = max of current window.

**Complexity:** O(n) time, O(k) space for the deque.

**Similar Problems:**

| Problem | Difficulty | Key Twist |
|---|---|---|
| Sliding Window Minimum | Easy variant | Same deque but ascending order; front = current min |
| Longest Continuous Subarray With Absolute Diff ≤ Limit | Medium | Two deques (max and min); shrink when max - min > limit |
| Jump Game VI | Medium | Sliding window DP with deque for optimal previous step |
| Constrained Subsequence Sum | Hard | Deque-based DP optimization for maximum sum subsequence |
| Maximum Sum of Subarray of Size K | Easy | Simpler fixed window sum without deque |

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
