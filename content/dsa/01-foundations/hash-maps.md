---
id: dsa-foundations-hash-maps
title: Hash Maps & Hash Sets
slug: /dsa/foundations/hash-maps
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Hash Maps & Hash Sets

## What It Is

A hash map (`HashMap` in Java) stores key-value pairs with **expected O(1)** insert, lookup, and delete.

**How it works:**
1. Compute `hash(key)` → an integer
2. Map that integer to a bucket index: `index = hash(key) % num_buckets`
3. Store the value at that bucket

```
key "apple" → hash("apple") = 93029210 → index = 93029210 % 8 = 2
key "mango" → hash("mango") = 48291923 → index = 48291923 % 8 = 3
```

---

## Complexity

| Operation | Expected | Worst case | Why worst case |
|-----------|----------|------------|----------------|
| Insert | O(1) | O(n) | All keys hash to same bucket (collision flood) |
| Lookup | O(1) | O(n) | Same as above |
| Delete | O(1) | O(n) | Same |

Worst case rarely occurs in practice with a good hash function.

---

## Collision Handling

**Chaining:** each bucket holds a linked list. Collisions just append to the list.

**Open addressing:** if a bucket is taken, probe to the next empty bucket.

Java's `HashMap` uses chaining with a balanced tree fallback (treeified at 8 entries). You don't need to implement this — just know it exists and that worst case is O(n).

---

## The Core Pattern: Counting & Remembering

**Pattern 1: Frequency count**
```java
// Count how many times each character appears
Map<Character, Integer> charFrequency(String s) {
    Map<Character, Integer> freq = new HashMap<>();
    for (char c : s.toCharArray()) {
        freq.merge(c, 1, Integer::sum);
    }
    return freq;
}
```

**Pattern 2: "Have I seen this before?"**
```java
// Two Sum — for each num, check if complement exists
int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();  // value → index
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

**Pattern 3: Group by key**
```java
// Group anagrams — sort each word to get canonical key
List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> groups = new HashMap<>();
    for (String s : strs) {
        char[] chars = s.toCharArray();
        Arrays.sort(chars);
        String key = new String(chars);  // "eat" → "aet"
        groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(groups.values());
}
```

**Pattern 4: Running count / accumulation**
```java
// Subarray sum equals k — count subarrays with sum exactly k
int subarraySum(int[] nums, int k) {
    int count = 0, prefix = 0;
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 1);  // prefix_sum → how many times seen

    for (int n : nums) {
        prefix += n;
        // If (prefix - k) was seen before, those subarrays sum to k
        count += seen.getOrDefault(prefix - k, 0);
        seen.merge(prefix, 1, Integer::sum);
    }

    return count;
}
```

---

## Hash Sets

A hash set is a hash map with no values — just keys. Use when you only care about **membership** (is X present?), not values.

```java
// Longest consecutive sequence
int longestConsecutive(int[] nums) {
    Set<Integer> numSet = new HashSet<>();
    for (int n : nums) numSet.add(n);
    int best = 0;

    for (int n : numSet) {
        if (!numSet.contains(n - 1)) {  // O(1) lookup — start of sequence
            int length = 1;
            while (numSet.contains(n + length)) length++;
            best = Math.max(best, length);
        }
    }

    return best;
}
// Time O(n) — each number visited at most twice
```

---

## Java HashMap/HashSet Specifics

```java
// HashMap
Map<String, Integer> map = new HashMap<>();
map.put("key", 1);                        // insert / update
map.getOrDefault("key", 0);              // safe access, default if absent
map.computeIfAbsent("key", k -> new ArrayList<>());  // insert default if missing
map.containsKey("key");                   // O(1) membership check
map.remove("key");                        // delete
map.entrySet();                           // (key, value) pairs
map.keySet(); map.values();               // key/value views
map.merge("key", 1, Integer::sum);        // increment counter idiom

// getOrDefault + merge idiom (like Python defaultdict(int))
for (char c : s.toCharArray()) {
    freq.merge(c, 1, Integer::sum);
}

// computeIfAbsent idiom (like Python defaultdict(list))
groups.computeIfAbsent(key, k -> new ArrayList<>()).add(value);

// LinkedHashMap — preserves insertion order (like Python dict / OrderedDict)
Map<String, Integer> ordered = new LinkedHashMap<>();

// TreeMap — sorted by key
Map<String, Integer> sorted = new TreeMap<>();

// HashSet operations
Set<Integer> a = new HashSet<>(Arrays.asList(1, 2, 3));
Set<Integer> b = new HashSet<>(Arrays.asList(2, 3, 4));
Set<Integer> union = new HashSet<>(a); union.addAll(b);        // {1,2,3,4}
Set<Integer> inter = new HashSet<>(a); inter.retainAll(b);     // {2,3}
Set<Integer> diff  = new HashSet<>(a); diff.removeAll(b);      // {1}
```

---

## Common Use Cases

| Use Case | Data Structure | Key Insight |
|----------|---------------|-------------|
| "Have I seen X?" | set | O(1) membership |
| "How many times did X appear?" | Counter/dict | Frequency map |
| "What's the index of X?" | dict | Value → index map |
| "Group things by property" | defaultdict(list) | Property → list of items |
| "Find X in O(1)" | dict | Store what you'll need later |

---

## Pitfalls

**Pitfall 1: Unhashable keys (mutable objects)**
```java
// WRONG — List is not usable as HashMap key (bad hashCode contract)
Map<List<Integer>, String> map = new HashMap<>();
List<Integer> key = new ArrayList<>(Arrays.asList(1, 2, 3));
map.put(key, "value");
key.add(4);           // mutating the key corrupts the map!

// RIGHT — use immutable key (String, Integer, record, etc.)
String key = "1,2,3";
map.put(key, "value");
```

**Pitfall 2: Modifying map while iterating**
```java
// WRONG — ConcurrentModificationException
for (String k : map.keySet()) {
    if (condition(k)) map.remove(k);
}

// RIGHT — use entrySet iterator or removeIf
map.entrySet().removeIf(e -> condition(e.getKey()));
```

**Pitfall 3: == vs equals() for Integer keys**
```java
Map<Integer, String> map = new HashMap<>();
map.put(200, "hi");
Integer key = 200;
map.get(key);           // works — HashMap uses equals()
key == 200;             // may be false (above Integer cache range)
key.equals(200);        // always correct
```

**Pitfall 4: HashMap is not ordered — use LinkedHashMap**
```java
// HashMap: iteration order is undefined
// LinkedHashMap: insertion order preserved
// TreeMap: sorted by key — O(log n) operations
Map<String, Integer> lru = new LinkedHashMap<>(16, 0.75f, true);  // access-order for LRU
```

---

## Practice Problems

| Problem | Pattern | Note |
|---------|---------|------|
| Two Sum | value → index map | Most classic hash map problem |
| Valid Anagram | frequency count | Compare two Counters |
| Group Anagrams | sorted string → group | Group by canonical key |
| Longest Consecutive Sequence | set + range start detection | O(n) instead of O(n log n) |
| Subarray Sum Equals K | prefix sum + hash map | Count (prefix - k) occurrences |
| Top K Frequent Elements | Counter + heap or bucket sort | Frequency then rank |
| LRU Cache | OrderedDict | Move accessed key to end |
