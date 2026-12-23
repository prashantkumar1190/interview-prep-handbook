---
id: dsa-foundations-strings
title: Strings
slug: /dsa/foundations/strings
track: dsa
prerequisites: []
minutes: 6
tags: []
---

# Strings

## What It Is

Strings are sequences of characters. In most languages they are **immutable** — once created, they cannot be changed in place. This has major performance implications.

---

## Complexity Reference

| Operation | Java | Note |
|-----------|------|------|
| Index access `s.charAt(i)` | O(1) | |
| Substring `s.substring(i,j)` | O(j-i) | Creates a new string |
| Concatenation `s + t` | O(len(s) + len(t)) | Creates a new string |
| `s.contains(t)` / `s.indexOf(t)` | O(n·m) | n = len(s), m = len(pattern) |
| `s.length()` | O(1) | Stored in object |
| Split/join | O(n) | |
| String build in loop | **O(n²)** if using `+=` | Use `StringBuilder` instead |

---

## Critical: String Building

```java
// WRONG — O(n²). Each + creates a new String object.
String result = "";
for (char c : chars) {
    result += c;  // copies all of result each time
}

// RIGHT — O(n). Use StringBuilder.
StringBuilder sb = new StringBuilder();
for (char c : chars) {
    sb.append(c);
}
String result = sb.toString();

// Or with stream + filter
String result = new String(chars).chars()
    .filter(c -> condition((char) c))
    .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
    .toString();
```

---

## Core Patterns

### Character Frequency Map

The backbone of most string problems:

```java
// Valid Anagram — are s and t anagrams?
boolean isAnagram(String s, String t) {
    if (s.length() != t.length()) return false;

    int[] count = new int[26];  // fixed-size array — faster than map for lowercase
    for (char c : s.toCharArray()) count[c - 'a']++;
    for (char c : t.toCharArray()) count[c - 'a']--;

    for (int x : count) if (x != 0) return false;
    return true;
}
```

For Unicode/general characters, use a map:
```java
boolean isAnagram(String s, String t) {
    Map<Character, Integer> freq = new HashMap<>();
    for (char c : s.toCharArray()) freq.merge(c, 1, Integer::sum);
    for (char c : t.toCharArray()) {
        if (freq.merge(c, -1, Integer::sum) < 0) return false;
    }
    return freq.values().stream().allMatch(v -> v == 0);
}
```

### Two Pointers for Palindromes

```java
boolean isPalindrome(String s) {
    // Clean: only alphanumeric, lowercase
    s = s.toLowerCase().replaceAll("[^a-z0-9]", "");
    int l = 0, r = s.length() - 1;
    while (l < r) {
        if (s.charAt(l) != s.charAt(r)) return false;
        l++; r--;
    }
    return true;
}
```

### Expand Around Center (Palindromic Substrings)

```java
int countPalindromes(String s) {
    int[] count = {0};

    for (int i = 0; i < s.length(); i++) {
        expand(s, i, i, count);      // odd length palindromes
        expand(s, i, i + 1, count);  // even length palindromes
    }

    return count[0];
}
// Time O(n²), Space O(1)

void expand(String s, int l, int r, int[] count) {
    while (l >= 0 && r < s.length() && s.charAt(l) == s.charAt(r)) {
        count[0]++;
        l--; r++;
    }
}
```

### Sliding Window on Strings

```java
// Longest substring without repeating characters
int lengthOfLongestSubstring(String s) {
    Map<Character, Integer> seen = new HashMap<>();  // char → last index seen
    int l = 0, best = 0;

    for (int r = 0; r < s.length(); r++) {
        char c = s.charAt(r);
        if (seen.containsKey(c) && seen.get(c) >= l) {
            l = seen.get(c) + 1;  // shrink window past the duplicate
        }
        seen.put(c, r);
        best = Math.max(best, r - l + 1);
    }

    return best;
}
```

### Encode / Decode Strings

```java
// Length-prefix encoding — works even when strings contain the delimiter
String encode(List<String> strs) {
    StringBuilder sb = new StringBuilder();
    for (String s : strs) sb.append(s.length()).append('#').append(s);
    return sb.toString();
}

List<String> decode(String s) {
    List<String> result = new ArrayList<>();
    int i = 0;
    while (i < s.length()) {
        int j = s.indexOf('#', i);
        int length = Integer.parseInt(s.substring(i, j));
        result.add(s.substring(j + 1, j + 1 + length));
        i = j + 1 + length;
    }
    return result;
}
```

---

## Useful Java String Methods

```java
String s = "Hello, World!";

s.toLowerCase()                      // "hello, world!"
s.toUpperCase()                      // "HELLO, WORLD!"
s.trim()                             // strip whitespace from both ends
s.strip()                            // Unicode-aware trim (Java 11+)
s.split(",")                         // ["Hello", " World!"]
s.split("\\s+")                      // split on any whitespace
String.join(",", "a", "b", "c")      // "a,b,c"
s.replace("l", "r")                  // "Herro, Worrd!"
s.startsWith("Hello")                // true
s.endsWith("!")                      // true
s.indexOf("World")                   // 7, or -1 if not found
s.substring(7, 12)                   // "World"
s.charAt(0)                          // 'H'
s.length()                           // 13
s.contains("World")                  // true
Character.isLetter('A')              // true
Character.isDigit('5')               // true
Character.isLetterOrDigit('A')       // true
(int) 'A'                            // 65 — char to ASCII int
(char) 65                            // 'A' — int to char

// Comparison is lexicographic
"apple".compareTo("banana") < 0;     // true
Arrays.sort(new String[]{"banana","apple"});  // ["apple","banana"]

// Convert between char[] and String
char[] chars = s.toCharArray();
String rebuilt = new String(chars);
```

---

## ASCII / Unicode Tricks

```java
// Lowercase letter index (a=0, b=1, ..., z=25)
int idx = c - 'a';

// Uppercase letter index
int idx = c - 'A';

// Count letter frequencies with array instead of map
int[] freq = new int[26];
for (char c : s.toCharArray()) {
    freq[c - 'a']++;
}
```

---

## Pattern Recognition

| Problem shape | Pattern |
|--------------|---------|
| "Are these two strings related (anagram, permutation)?" | Frequency map comparison |
| "Is this string a palindrome?" | Two pointers or expand around center |
| "Find longest/shortest substring satisfying condition" | Sliding window |
| "Find all occurrences of pattern in text" | KMP or just `in` / `.find()` for interviews |
| "Reconstruct string from operations" | Stack |
| "Compare groups of strings" | Sort each string as canonical key, group |

---

## Pitfalls

**Pitfall 1: String concatenation in a loop**
```java
// O(n²) — don't do this
String result = "";
for (char c : s.toCharArray()) {
    result += c;  // creates a new String each time
}

// RIGHT — O(n)
StringBuilder sb = new StringBuilder();
for (char c : s.toCharArray()) sb.append(c);
String result = sb.toString();
```

**Pitfall 2: Strings are immutable — charAt not settable**
```java
String s = "hello";
// s.charAt(0) = 'H';  // won't compile — no setter

// Convert to char[] to modify
char[] chars = s.toCharArray();
chars[0] = 'H';
s = new String(chars);  // "Hello"
```

**Pitfall 3: substring indices (end is exclusive)**
```java
String s = "hello";
s.substring(1, 4);    // "ell" — indices 1,2,3; end is exclusive
s.substring(0, 3);    // "hel" — first 3 characters
s.substring(2);       // "llo" — from index 2 to end
s.charAt(s.length() - 1);  // 'o' — last character
new StringBuilder(s).reverse().toString();  // "olleh" — reverse
```

**Pitfall 4: == vs equals() for Strings**
```java
String a = "hello";
String b = new String("hello");
a == b;        // may be false — different objects
a.equals(b);   // true — always use equals() for content comparison
```

---

## Practice Problems

| Problem | Pattern | Complexity |
|---------|---------|------------|
| Valid Anagram | Frequency map | O(n) |
| Group Anagrams | Sort as key + hash map | O(n·k log k) |
| Longest Substring Without Repeating Characters | Sliding window | O(n) |
| Palindromic Substrings | Expand around center | O(n²) |
| Minimum Window Substring | Sliding window variable | O(n) |
| Encode and Decode Strings | Length-prefix encoding | O(n) |
| Valid Palindrome | Two pointers | O(n) |
